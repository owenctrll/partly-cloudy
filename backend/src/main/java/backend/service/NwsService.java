package backend.service;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import backend.model.WeatherAlert;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Active and recently ended weather alerts from the National Weather
 * Service, cached in WeatherCache. Failures reaching NWS or reading its
 * response become a 502, which isn't cached.
 */
@Service
public class NwsService {

    private static final Logger log = LoggerFactory.getLogger(NwsService.class);

    private static final String NWS_BASE = "https://api.weather.gov";

    // Alerts change quickly, so keep them short.
    private static final long ALERT_TTL_MILLIS = 2 * 60 * 1000; // 2 minutes
    private static final long HISTORY_TTL_MILLIS = 10 * 60 * 1000; // 10 minutes

    // Without timeouts a hung NWS request would hold the server thread (and
    // the user's request) open indefinitely.
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(15);

    // Same events ending this close together are treated as one alert in
    // the history (see fetchAlertHistory).
    private static final long MERGE_WINDOW_HOURS = 12;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final WeatherCache weatherCache;

    public NwsService(WeatherCache weatherCache) {
        this.weatherCache = weatherCache;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT);
        factory.setReadTimeout(READ_TIMEOUT);
        this.restTemplate = new RestTemplate(factory);
    }

    public List<WeatherAlert> getActiveAlerts(double latitude, double longitude) {
        String key = WeatherCache.key("alerts", latitude, longitude);
        return weatherCache.get(key, ALERT_TTL_MILLIS, () -> fetchActiveAlerts(latitude, longitude));
    }

    public List<WeatherAlert> getAlertHistory(double latitude, double longitude) {
        String key = WeatherCache.key("history", latitude, longitude);
        return weatherCache.get(key, HISTORY_TTL_MILLIS, () -> fetchAlertHistory(latitude, longitude));
    }

    // Package-private, not private, so NwsServiceCacheTest can stub it.
    List<WeatherAlert> fetchActiveAlerts(double latitude, double longitude) {
        // NWS lists test messages (like the Tsunami Warning Center's routine
        // "TEST Tsunami Warning") with the real ones unless asked not to.
        // These alerts feed the app and the push job, so a test must never
        // get through.
        return actualAlerts(getFeatures(
                NWS_BASE + "/alerts/active?status=actual&point=" + latitude + "," + longitude));
    }

    // Also skips anything not marked "Actual" (Test, Exercise, System,
    // Draft), in case the status filter above is ever dropped or ignored.
    static List<WeatherAlert> actualAlerts(JsonNode features) {
        List<WeatherAlert> alerts = new ArrayList<>();
        for (JsonNode feature : features) {
            JsonNode properties = feature.get("properties");
            if (properties != null && "Actual".equals(getText(properties, "status"))) {
                alerts.add(toWeatherAlert(feature, properties));
            }
        }
        return alerts;
    }

    // Alerts for a location that have already ended, newest first. NWS
    // keeps about the last 7 days. Each update or cancellation of an alert
    // is its own NWS message that lists the earlier ones in "references",
    // so only the last message in each chain is kept.
    //
    // Package-private, not private, so NwsServiceCacheTest can stub it.
    List<WeatherAlert> fetchAlertHistory(double latitude, double longitude) {
        JsonNode features = getFeatures(
                NWS_BASE + "/alerts?status=actual&point=" + latitude + "," + longitude);

        // IDs of messages that a later message updated or cancelled.
        Set<String> replaced = new HashSet<>();
        for (JsonNode feature : features) {
            for (JsonNode reference : feature.path("properties").path("references")) {
                replaced.add(reference.path("identifier").asText());
            }
        }

        OffsetDateTime now = OffsetDateTime.now();
        List<WeatherAlert> history = new ArrayList<>();

        try {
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
        } catch (DateTimeParseException e) {
            throw nwsFailure("NWS alert history had an unreadable date", e);
        }

        history.sort(Comparator.comparing(NwsService::endOf).reversed());

        // Cancelling an alert for part of its area while extending it for the
        // rest starts separate chains for the same event. Treat the same
        // event ending within 12 hours as one alert and keep the one that
        // ended last (the list is newest first, so the first one seen).
        List<WeatherAlert> merged = new ArrayList<>();
        for (WeatherAlert alert : history) {
            OffsetDateTime mergeCutoff = endOf(alert).plusHours(MERGE_WINDOW_HOURS);
            boolean duplicate = merged.stream().anyMatch(kept ->
                    kept.getEvent() != null
                    && kept.getEvent().equals(alert.getEvent())
                    && !endOf(kept).isAfter(mergeCutoff));
            if (!duplicate) {
                merged.add(alert);
            }
        }
        return merged;
    }

    // The "features" array (one entry per alert message) from an NWS alerts
    // URL. Empty when NWS sends no features field.
    private JsonNode getFeatures(String url) {
        HttpHeaders headers = new HttpHeaders();
        // NWS asks every client to identify itself and may block requests
        // without a User-Agent.
        headers.set("User-Agent", "PartlyCloudy/1.0 (weather information app)");
        headers.setAccept(List.of(MediaType.parseMediaType("application/geo+json")));

        String body;
        try {
            body = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), String.class)
                    .getBody();
        } catch (RestClientException e) {
            throw nwsFailure("NWS alerts request failed", e);
        }

        if (body == null || body.isBlank()) {
            throw nwsFailure("NWS returned an empty response", null);
        }

        JsonNode features;
        try {
            features = objectMapper.readTree(body).path("features");
        } catch (Exception e) {
            throw nwsFailure("NWS returned invalid JSON", e);
        }

        return features.isArray() ? features : objectMapper.createArrayNode();
    }

    // Copies the NWS fields the app uses into a WeatherAlert.
    private static WeatherAlert toWeatherAlert(JsonNode feature, JsonNode properties) {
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

    // A text field's value, or null if the field is missing or null.
    private static String getText(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }

    // Logged here because Spring doesn't log the cause of a
    // ResponseStatusException, and the app only sees "502".
    private static ResponseStatusException nwsFailure(String message, Throwable cause) {
        log.warn("Weather alerts failed: {}", message, cause);
        return new ResponseStatusException(
                HttpStatus.BAD_GATEWAY, "Weather alerts are unavailable right now.", cause);
    }
}
