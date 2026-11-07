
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

    // tests firestore alert reservations for multiple devices
    @PostMapping("/test-dedup")
    public Map<String, Object> testDeduplication() throws Exception {

        // use fake ids so no real users or alerts are affected
        String uid = "dedup-test-user";
        String locationId = "dedup-test-location";
        String alertId = "test-" + UUID.randomUUID();

        // create two test device ids
        String deviceA = "test-device-a";
        String deviceB = "test-device-b";

        // reserve the alert for device a
        String firstReservation = firestoreService.reserveAlert(
                uid, locationId, alertId, deviceA);

        // try reserving the same alert for device a again
        String duplicateReservation = firestoreService.reserveAlert(
                uid, locationId, alertId, deviceA);

        // make sure device b can reserve the same alert
        String secondDeviceReservation = firestoreService.reserveAlert(
                uid, locationId, alertId, deviceB);

        // release device a reservation to simulate a failed send
        if (firstReservation != null) {
            firestoreService.releaseAlertReservation(
                    uid, locationId, alertId,
                    deviceA, firstReservation);
        }

        // verify device a can retry after a failed send
        String retryReservation = firestoreService.reserveAlert(
                uid, locationId, alertId, deviceA);

        // mark device a notification as sent
        boolean markedDeviceA = false;

        if (retryReservation != null) {
            markedDeviceA = firestoreService.markAlertSent(
                    uid, locationId, alertId,
                    deviceA, retryReservation);
        }

        // mark device b notification as sent
        boolean markedDeviceB = false;

        if (secondDeviceReservation != null) {
            markedDeviceB = firestoreService.markAlertSent(
                    uid, locationId, alertId,
                    deviceB, secondDeviceReservation);
        }

        // check that neither device can reserve the same alert again
        String afterSentA = firestoreService.reserveAlert(
                uid, locationId, alertId, deviceA);

        String afterSentB = firestoreService.reserveAlert(
                uid, locationId, alertId, deviceB);

        // verify all stages of the test
        boolean passed =
                firstReservation != null
                && duplicateReservation == null
                && secondDeviceReservation != null
                && retryReservation != null
                && markedDeviceA
                && markedDeviceB
                && afterSentA == null
                && afterSentB == null;

        // return the results of each test
        return Map.of(
                "firstReservation", firstReservation != null,
                "duplicateBlocked", duplicateReservation == null,
                "secondDeviceAllowed", secondDeviceReservation != null,
                "retryAllowed", retryReservation != null,
                "deviceAMarkedSent", markedDeviceA,
                "deviceBMarkedSent", markedDeviceB,
                "bothDuplicatesBlocked",
                        afterSentA == null && afterSentB == null,
                "passed", passed
        );
    }

    // manually sends eligible nws alerts only to the test account
    @PostMapping("/send-test")
    public Map<String, String> sendTestAlerts() throws Exception {

        alertProcessingService.sendTestUserAlerts();

        return Map.of(
                "status", "completed",
                "message", "Test user alert processing completed"
        );
    }

}
