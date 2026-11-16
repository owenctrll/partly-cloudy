package backend.controller;

import java.time.OffsetDateTime;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import backend.model.WeatherAlert;
import backend.service.AlertProcessingService;

/**
 * DEV ONLY: sends a simulated NWS alert through the real processing path
 * (settings, level filtering, Firestore reservations, FCM) so the workflow can
 * be tested without waiting for severe weather.
 *
 * It only ever sends to the user configured in FCM_TEST_UID. Remove this class
 * or protect it before deploying.
 * code help from claude
 */
@RestController
@RequestMapping("/api/dev/alerts")
public class SimulatedAlertController {

    private final AlertProcessingService alertProcessingService;

    public SimulatedAlertController(AlertProcessingService alertProcessingService) {
        this.alertProcessingService = alertProcessingService;
    }

    // POST /api/dev/alerts/simulate?alertId=sim-001&event=Tornado%20Warning
    @PostMapping("/simulate")
    public Map<String, Object> simulate(
            @RequestParam(defaultValue = "sim-001") String alertId,
            @RequestParam(defaultValue = "Tornado Warning") String event) {

        try {
            alertProcessingService.sendTestUserAlerts(buildAlert(alertId, event));
        } catch (IllegalStateException e) {
            // FCM_TEST_UID is not configured
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "Simulated alert failed: " + e.getMessage());
        }

        return Map.of(
                "processed", true,
                "alertId", alertId,
                "event", event,
                "note", "Check the backend log and Firestore sentAlerts for the result");
    }

    // Builds an alert with the fields the processor and NotificationService use.
    private WeatherAlert buildAlert(String alertId, String event) {
        WeatherAlert alert = new WeatherAlert();
        alert.setId(alertId);
        alert.setEvent(event);
        alert.setMessageType("Alert");
        alert.setSeverity("Extreme");
        alert.setUrgency("Immediate");
        alert.setCertainty("Observed");
        alert.setSenderName("Simulated test");
        alert.setHeadline("TEST: " + event + " (simulated alert)");
        alert.setDescription("Simulated alert used to test notification delivery.");
        alert.setInstruction("No action needed.");
        alert.setSent(OffsetDateTime.now().toString());
        return alert;
    }
}
