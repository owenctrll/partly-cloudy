package backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import backend.model.WeatherAlert;

/**
 * NWS sends test messages alongside real alerts. On Nov 17 2026 a routine
 * "TEST Tsunami Warning" for the East and Gulf coasts reached the app and
 * was pushed to people, so anything not marked "Actual" must be dropped.
 */
class NwsServiceStatusTest {

    private static JsonNode feature(String id, String event, String status) {
        return new ObjectMapper().createObjectNode()
                .put("id", id)
                .set("properties", new ObjectMapper().createObjectNode()
                        .put("event", event)
                        .put("status", status)
                        .put("messageType", "Alert"));
    }

    @Test
    void keepsOnlyActualAlerts() {
        JsonNode features = new ObjectMapper().createArrayNode()
                .add(feature("a", "Tsunami Warning", "Test"))
                .add(feature("b", "Flood Watch", "Actual"))
                .add(feature("c", "Tornado Warning", "Exercise"))
                .add(feature("d", "Rip Current Statement", "Actual"))
                .add(feature("e", "Severe Thunderstorm Warning", "System"));

        List<WeatherAlert> alerts = NwsService.actualAlerts(features);

        assertEquals(List.of("Flood Watch", "Rip Current Statement"),
                alerts.stream().map(WeatherAlert::getEvent).toList());
    }

    @Test
    void dropsAlertsWithNoStatus() {
        JsonNode features = new ObjectMapper().createArrayNode()
                .add(new ObjectMapper().createObjectNode().put("id", "x")
                        .set("properties", new ObjectMapper().createObjectNode().put("event", "Flood Watch")));

        assertEquals(0, NwsService.actualAlerts(features).size());
    }
}
