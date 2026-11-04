
package backend;

import java.util.Map;
import java.util.UUID;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import backend.service.AlertProcessingService;

@RestController
@Profile("dev")
@RequestMapping("/api/dev/alerts")
public class AlertTestController {

    // service for checking active nws alerts
    private final AlertProcessingService alertProcessingService;

    // firestore service for testing alert deduplication
    private final FirestoreService firestoreService;

    // constructor for the services used by this controller
    public AlertTestController(
            AlertProcessingService alertProcessingService,
            FirestoreService firestoreService) {

        this.alertProcessingService = alertProcessingService;
        this.firestoreService = firestoreService;
    }

    // manually checks active alerts for all saved locations
    @PostMapping("/check")
    public Map<String, String> checkAlerts() {

        alertProcessingService.checkAllSavedLocations();

        return Map.of(
                "status", "completed",
                "message", "NWS alert check completed"
        );
    }

    // tests the firestore alert reservation system
    @PostMapping("/test-dedup")
    public Map<String, Object> testDeduplication() throws Exception {

        // use fake ids so no real users or alerts are affected
        String uid = "dedup-test-user";
        String locationId = "__dedup_test_location__";
        String alertId = "test-" + UUID.randomUUID();

        // reserve the alert for the first time
        String firstReservation = firestoreService.reserveAlert(
                uid, locationId, alertId);

        // try reserving the same alert again
        String duplicateReservation = firestoreService.reserveAlert(
                uid, locationId, alertId);

        // release the first reservation to simulate a failed send
        firestoreService.releaseAlertReservation(
                uid, locationId, alertId, firstReservation);

        // try again after the reservation was released
        String retryReservation = firestoreService.reserveAlert(
                uid, locationId, alertId);

        // mark the alert as successfully sent
        boolean markedSent = firestoreService.markAlertSent(
                uid, locationId, alertId, retryReservation);

        // confirm the sent alert cannot be reserved again
        String afterSentReservation = firestoreService.reserveAlert(
                uid, locationId, alertId);

        // verify each stage behaved correctly
        boolean passed =
                firstReservation != null
                && duplicateReservation == null
                && retryReservation != null
                && markedSent
                && afterSentReservation == null;

        return Map.of(
                "firstReservation", firstReservation != null,
                "duplicateBlocked", duplicateReservation == null,
                "retryAllowed", retryReservation != null,
                "markedSent", markedSent,
                "sentDuplicateBlocked", afterSentReservation == null,
                "passed", passed
        );
    }
}
