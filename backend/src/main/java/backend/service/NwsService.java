package backend.service;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import backend.model.WeatherAlert;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;


@Service
public class NwsService {
    // RestTemplate for making HTTP requests
    private final RestTemplate restTemplate = new RestTemplate();

    // ObjectMapper for parsing JSON responses
    private final ObjectMapper objectMapper = new ObjectMapper();

    // WeatherCache for caching NWS responses
    private final WeatherCache weatherCache;


public NwsService(WeatherCache weatherCache) {
    this.weatherCache = weatherCache;
    // apply custom user-agent so NWS can identify the application
    restTemplate.getInterceptors().add((request, body, execution) -> {
        request.getHeaders().set(
            "User-Agent",
            "PartlyCloudy/1.0 (contact: owen.cantrell@okstate.edu)"
        );
        request.getHeaders().set("Accept", "application/geo+json");

        return execution.execute(request, body);
    });
}


    // keep alerts short
    private static final long ALERT_TTL_MILLIS = 2 * 60 * 1000; // 2 minutes
    private static final long HISTORY_TTL_MILLIS = 10 * 60 * 1000; // 10 minutes

    public List<WeatherAlert> getActiveAlerts(double latitude, double longitude) {
        String key = WeatherCache.key("alerts", latitude, longitude);
        return weatherCache.get(key, ALERT_TTL_MILLIS, () -> fetchActiveAlerts(latitude, longitude));
    }

    public List<WeatherAlert> getAlertHistory(double latitude, double longitude) {
        String key = WeatherCache.key("history", latitude, longitude);
        return weatherCache.get(key, HISTORY_TTL_MILLIS, () -> fetchAlertHistory(latitude, longitude));
    }

    public List<WeatherAlert> fetchActiveAlerts(double latitude, double longitude) {

        // Construct the URL for the NWS API request
        String url = "https://api.weather.gov/alerts/active?point="+ latitude + "," + longitude;

        //list to hold the weather alerts retrieved from the NWS API
        List<WeatherAlert> alerts = new ArrayList<>();

        try {
            //send a GET request to the NWS API and retrieve the response as a String
            String response = restTemplate.getForObject(url, String.class);

            // Check if the response is null or empty
            if (response == null || response.isEmpty()) {
                throw new RuntimeException("NWS returned an empty response");
            }

            //converts json response into a tree that can be searched
            JsonNode root = objectMapper.readTree(response);

            //NWS repsonse stores individual alerts
            JsonNode features = root.get("features");

            //makes sure features field exists and is an array
            if (features != null && features.isArray()) {
                for(JsonNode feature : features) {

                    JsonNode properties = feature.get("properties");

                    if (properties == null) {
                        continue;
                    }

                    alerts.add(toWeatherAlert(feature, properties));
                }
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to retrieve weather alerts from NWS", e);
        }

        return alerts;
    }

    // Alerts for a location that have already ended, newest first. NWS
    // keeps about the last 7 days. Each update or cancellation of an alert
    // is its own NWS message that lists the earlier ones in "references",
    // so only the last message in each chain is kept.
    public List<WeatherAlert> fetchAlertHistory(double latitude, double longitude) {
        String url = "https://api.weather.gov/alerts?status=actual&point=" + latitude + "," + longitude;
        List<WeatherAlert> history = new ArrayList<>();

        try {
            String response = restTemplate.getForObject(url, String.class);

            if (response == null || response.isEmpty()) {
                throw new RuntimeException("NWS returned an empty response");
            }

            JsonNode features = objectMapper.readTree(response).get("features");

            if (features == null || !features.isArray()) {
                return history;
            }

            // IDs of messages that a later message updated or cancelled.
            Set<String> replaced = new HashSet<>();
            for (JsonNode feature : features) {
                JsonNode references = feature.path("properties").path("references");
                for (JsonNode reference : references) {
                    replaced.add(reference.path("identifier").asText());
                }
            }

            OffsetDateTime now = OffsetDateTime.now();

            for (JsonNode feature : features) {
                JsonNode properties = feature.get("properties");

                if (properties == null || replaced.contains(getText(properties, "id"))) {
                    continue;
                }

                WeatherAlert alert = toWeatherAlert(feature, properties);
                OffsetDateTime end = endOf(alert);

                // Skip alerts still in effect; those come from getActiveAlerts.
                if (end == null || end.isAfter(now)) {
                    continue;
                }

                history.add(alert);
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to retrieve alert history from NWS", e);
        }

        history.sort(Comparator.comparing(NwsService::endOf).reversed());

        // Cancelling an alert for part of its area while extending it for the
        // rest starts separate chains for the same event. Treat the same
        // event ending within 12 hours as one alert and keep the one that
        // ended last (the list is newest first, so the first one seen).
        List<WeatherAlert> merged = new ArrayList<>();
        for (WeatherAlert alert : history) {
            boolean duplicate = merged.stream().anyMatch(kept ->
                    kept.getEvent() != null
                    && kept.getEvent().equals(alert.getEvent())
                    && !endOf(kept).isAfter(endOf(alert).plusHours(12)));
            if (!duplicate) {
                merged.add(alert);
            }
        }
        return merged;
    }

    // Copies the NWS fields the app uses into a WeatherAlert.
    private WeatherAlert toWeatherAlert(JsonNode feature, JsonNode properties) {
        WeatherAlert alert = new WeatherAlert();

        alert.setId(getText(feature, "id"));
        alert.setSenderName(getText(properties, "senderName"));
        alert.setEvent(getText(properties, "event"));
        alert.setSeverity(getText(properties, "severity"));
        alert.setUrgency(getText(properties, "urgency"));
        alert.setCertainty(getText(properties, "certainty"));
        alert.setArea(getText(properties, "areaDesc"));
        alert.setHeadline(getText(properties, "headline"));
        alert.setDescription(getText(properties, "description"));
        alert.setInstruction(getText(properties, "instruction"));
        alert.setEffective(getText(properties, "effective"));
        alert.setExpires(getText(properties, "expires"));
        alert.setEnds(getText(properties, "ends"));
        alert.setMessageType(getText(properties, "messageType"));
        alert.setSent(getText(properties, "sent"));

        return alert;
    }

    // When the alert ended: the send time for a Cancel (its "ends" is the
    // original planned end), otherwise "ends", falling back to "expires".
    private static OffsetDateTime endOf(WeatherAlert alert) {
        String end;
        if ("Cancel".equals(alert.getMessageType()) && alert.getSent() != null) {
            end = alert.getSent();
        } else {
            end = alert.getEnds() != null ? alert.getEnds() : alert.getExpires();
        }
        return end == null ? null : OffsetDateTime.parse(end);
    }

    // Safely gets a text value from a JSON field.
    // Returns null if the field does not exist or has a null value.
    private String getText(JsonNode node, String field) {
        JsonNode value = node.get(field);

        if (value == null || value.isNull()) {
            return null;
        }

        return value.asText();
    }
}