package backend.service;

import java.time.Duration;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import backend.model.GeminiSummary;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class GeminiService {

    private static final String NWS_BASE_URL = "https://api.weather.gov";
    private static final String GEMINI_BASE_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/";

    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);
    private static final Duration NWS_READ_TIMEOUT = Duration.ofSeconds(10);
    // Gemini usually answers in a few seconds, but long discussions can take longer.
    private static final Duration GEMINI_READ_TIMEOUT = Duration.ofSeconds(30);

    private final RestClient nwsClient;
    private final RestClient geminiClient;
    private final ObjectMapper objectMapper;
    private final ForecastService forecastService;
    private final String geminiApiKey;
    private final String geminiModel;

    public GeminiService(
            ObjectMapper objectMapper,
            ForecastService forecastService,
            @Value("${gemini.api-key}") String geminiApiKey,
            // Default model is set in application.properties (GEMINI_MODEL overrides it).
            @Value("${gemini.model}") String geminiModel) {

        this.objectMapper = objectMapper;
        this.forecastService = forecastService;
        this.geminiApiKey = geminiApiKey;
        this.geminiModel = geminiModel;

        this.nwsClient = RestClient.builder()
                .baseUrl(NWS_BASE_URL)
                .requestFactory(timeouts(NWS_READ_TIMEOUT))
                .defaultHeader("User-Agent",
                        "PartlyCloudy/1.0 (weather information app)")
                .defaultHeader("Accept", "application/geo+json")
                .build();

        this.geminiClient = RestClient.builder()
                .baseUrl(GEMINI_BASE_URL)
                .requestFactory(timeouts(GEMINI_READ_TIMEOUT))
                .build();
    }

    // Without timeouts a hung NWS or Gemini request would hold the server
    // thread (and the user's request) open indefinitely.
    private static SimpleClientHttpRequestFactory timeouts(Duration readTimeout) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT);
        factory.setReadTimeout(readTimeout);
        return factory;
    }

    /**
     * Finds the NWS forecast office that covers these coordinates and returns
     * that office's summary. Every city under the same office gets the same
     * summary; city/state are only added as labels for the location asked about.
     */
    public GeminiSummary getSummaryForLocation(double lat, double lon) {
        // Find the NWS forecast office and the city/state for these coordinates.
        // Uses ForecastService's cached points lookup, so this is usually
        // already loaded from when the forecast for this location was fetched.
        JsonNode pointsResponse = forecastService.getPoints(lat, lon);

        JsonNode properties = requireNode(pointsResponse, "properties");
        JsonNode relativeLocation = requireNode(properties, "relativeLocation");
        JsonNode locationProperties = requireNode(relativeLocation, "properties");

        String city = textValue(locationProperties, "city");
        String state = textValue(locationProperties, "state");
        String forecastOfficeUrl = textValue(properties, "forecastOffice");

        if (city == null || state == null || forecastOfficeUrl == null) {
            throw new IllegalStateException(
                    "NWS did not return the city or forecast office for these coordinates.");
        }

        String office = forecastOfficeUrl.substring(
                forecastOfficeUrl.lastIndexOf('/') + 1);

        GeminiSummary summary = getOfficeSummary(office);
        summary.setCity(city);
        summary.setState(state);
        return summary;
    }

    /**
     * Summarizes the latest Area Forecast Discussion for one NWS forecast
     * office (e.g. "OUN"). The result depends only on the office, not on any
     * city in it.
     */
    public GeminiSummary getOfficeSummary(String office) {
        // Get the latest Area Forecast Discussion product for that NWS office.
        JsonNode productsResponse = nwsClient.get()
                .uri("/products/types/AFD/locations/{office}", office)
                .retrieve()
                .body(JsonNode.class);

        JsonNode products = requireNode(productsResponse, "@graph");
        if (!products.isArray() || products.isEmpty()) {
            throw new IllegalStateException(
                    "No Area Forecast Discussion is currently available for office " + office);
        }

        JsonNode latestProduct = products.get(0);
        String productId = textValue(latestProduct, "id");
        String issuanceTime = textValue(latestProduct, "issuanceTime");

        if (productId == null) {
            throw new IllegalStateException("NWS returned an AFD without a product ID.");
        }

        JsonNode productResponse = nwsClient.get()
                .uri("/products/{productId}", productId)
                .retrieve()
                .body(JsonNode.class);

        String discussion = textValue(productResponse, "productText");
        if (discussion == null || discussion.isBlank()) {
            throw new IllegalStateException("The NWS forecast discussion was empty.");
        }

        String prompt = buildPrompt(office, discussion);

        Map<String, Object> geminiRequest = Map.of(
                "contents", new Object[] {
                        Map.of("parts", new Object[] {
                                Map.of("text", prompt)
                        })
                },
                "generationConfig", Map.of(
                        "responseMimeType", "application/json"
                )
        );

        JsonNode geminiResponse = geminiClient.post()
                .uri("/{model}:generateContent", geminiModel)
                .header("x-goog-api-key", geminiApiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(geminiRequest)
                .retrieve()
                .body(JsonNode.class);

        String generatedText = extractGeminiText(geminiResponse);

        try {
            JsonNode summaryJson = objectMapper.readTree(generatedText);

            GeminiSummary summary = new GeminiSummary();
            summary.setOffice(office);
            summary.setOverview(textValue(summaryJson, "overview"));
            summary.setToday(textValue(summaryJson, "today"));
            summary.setUpcoming(textValue(summaryJson, "upcoming"));
            summary.setSevereWeather(textValue(summaryJson, "severeWeather"));
            summary.setConfidence(textValue(summaryJson, "confidence"));
            summary.setLastUpdated(issuanceTime);
            summary.setSourceProductId(productId);

            return summary;
        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Gemini returned a summary that could not be parsed as JSON.",
                    exception);
        }
    }

    private String buildPrompt(String office, String discussion) {

        return """
                You are the forecast-discussion summarizer for Partly Cloudy.

                Summarize the National Weather Service Area Forecast Discussion
                issued by NWS forecast office %s. The same summary will be shown
                to users in every city this office covers, so summarize the
                office's whole forecast area rather than any single city.

                When the discussion says conditions differ across the area
                (for example north vs. south, or higher vs. lower elevations),
                keep those regional differences and name the parts of the area
                the discussion names.

                Requirements:
                - Use plain language understandable to the general public.
                - Preserve forecast timing, uncertainty, and meteorologist confidence.
                - Do not invent temperatures, probabilities, timing, or impacts.
                - Do not present a threat as affecting the whole area when the
                  discussion limits it to part of the area.
                - Do not contradict official NWS watches, warnings, or instructions.
                - This is a summary of the discussion, not an official NWS forecast.

                Return valid JSON only, with exactly these string fields:
                {
                  "overview": "Brief overall outlook for the forecast area",
                  "today": "What the discussion says about today",
                  "upcoming": "Expected changes over the next several days",
                  "severeWeather": "Severe-weather potential, and which parts of the area it applies to",
                  "confidence": "The confidence or uncertainty stated by the forecasters"
                }

                Use an empty string when a field is not addressed by the discussion.
                Do not include Markdown fences or text outside the JSON.

                NWS AREA FORECAST DISCUSSION:
                %s
                """.formatted(office, discussion);
    }

    private String extractGeminiText(JsonNode response) {
        JsonNode candidates = requireNode(response, "candidates");
        if (!candidates.isArray() || candidates.isEmpty()) {
            throw new IllegalStateException(
                    "Gemini did not return a candidate. Check the API response and model.");
        }

        JsonNode parts = requireNode(
                requireNode(candidates.get(0), "content"), "parts");

        if (!parts.isArray() || parts.isEmpty()) {
            throw new IllegalStateException("Gemini returned no response text.");
        }

        String text = textValue(parts.get(0), "text");
        if (text == null || text.isBlank()) {
            throw new IllegalStateException("Gemini returned an empty response.");
        }
        return text;
    }

    private JsonNode requireNode(JsonNode node, String field) {
        if (node == null || node.get(field) == null || node.get(field).isNull()) {
            throw new IllegalStateException(
                    "The response did not contain the expected field: " + field);
        }
        return node.get(field);
    }

    private String textValue(JsonNode node, String field) {
        if (node == null || node.get(field) == null || node.get(field).isNull()) {
            return null;
        }
        return node.get(field).asString();
    }
}
