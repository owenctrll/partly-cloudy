package backend.bdd;

import backend.FirestoreService;
import backend.NotificationService;
import backend.service.AlertProcessingService;
import backend.service.NwsService;
import backend.model.WeatherAlert;

import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import io.cucumber.java.en.Then;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class NotificationSteps {

    private static final String UID = "test-user";
    private static final String LOCATION_ID = "test-location";
    private static final String DEVICE_ID = "test-device";
    private static final String ALERT_ID = "test-alert";
    private static final String FCM_TOKEN = "test-token";
    private static final String RESERVATION_ID = "test-reservation";

    private FirestoreService firestoreService;
    private NotificationService notificationService;
    private AlertProcessingService alertProcessingService;
    private WeatherAlert alert;

    // simulates whether the alert has been recorded as sent
    private boolean alertSent = false;

    @Given("a weather alert has already been sent to a device")
    public void sendInitialAlert() throws Exception {

        // mock the external services used by alert processing
        firestoreService = mock(FirestoreService.class);
        notificationService = mock(NotificationService.class);
        NwsService nwsService = mock(NwsService.class);

        // create our actual alert processing service
        alertProcessingService = new AlertProcessingService(
                firestoreService, nwsService, notificationService);

        // simulate a user with notifications enabled
        when(firestoreService.getAllUserIds())
                .thenReturn(List.of(UID));

        when(firestoreService.getNotificationSettings(UID))
                .thenReturn(Map.of(
                        "enabled", true,
                        "notifyFor", "act"
                ));

        // simulate the user's saved location
        when(firestoreService.getLocations(UID))
                .thenReturn(List.of(Map.of(
                        "id", LOCATION_ID,
                        "cityName", "Stillwater",
                        "placeId", "test-place-id",
                        "latitude", 36.1156,
                        "longitude", -97.0584
                )));

        // simulate a registered device
        when(firestoreService.getRegisteredDevices(UID))
                .thenReturn(List.of(Map.of(
                        "deviceId", DEVICE_ID,
                        "fcmToken", FCM_TOKEN
                )));

        // create a simulated active weather alert
        alert = mock(WeatherAlert.class);

        when(alert.getId()).thenReturn(ALERT_ID);
        when(alert.getEvent()).thenReturn("Tornado Warning");

        // alert expires one hour from now
        when(alert.getEnds())
                .thenReturn(Instant.now().plusSeconds(3600).toString());

        when(nwsService.getActiveAlerts(36.1156, -97.0584))
                .thenReturn(List.of(alert));

        // only allow a reservation if the alert hasn't been sent
        when(firestoreService.reserveAlert(
                UID, LOCATION_ID, ALERT_ID, DEVICE_ID))
                .thenAnswer(invocation -> {

                    if (alertSent) {
                        return null;
                    }

                    return RESERVATION_ID;
                });

        // simulate recording a successful notification in firestore
        when(firestoreService.markAlertSent(
                UID, LOCATION_ID, ALERT_ID, DEVICE_ID, RESERVATION_ID))
                .thenAnswer(invocation -> {
                    alertSent = true;
                    return true;
                });

        // run the actual alert processing logic for the first time
        assertTrue(alertProcessingService.sendAlertsToAllUsers());

        // verify that the initial notification was sent
        verify(notificationService).sendWeatherAlertToDevice(
                FCM_TOKEN, LOCATION_ID, "Stillwater", alert);

        assertTrue(alertSent);
    }

    @When("the same alert is processed again")
    public void processDuplicateAlert() throws Exception {

        // simulate the next scheduled alert check
        assertTrue(alertProcessingService.sendAlertsToAllUsers());
    }

    @Then("a duplicate notification should not be sent")
    public void verifyNoDuplicateNotification() throws Exception {

        // verify that the alert was checked for reservation twice
        verify(firestoreService, times(2)).reserveAlert(
                UID, LOCATION_ID, ALERT_ID, DEVICE_ID);

        // despite two checks, only one notification should be sent
        verify(notificationService, times(1)).sendWeatherAlertToDevice(
                FCM_TOKEN, LOCATION_ID, "Stillwater", alert);

        // the alert should only be recorded as sent once
        verify(firestoreService, times(1)).markAlertSent(
                UID, LOCATION_ID, ALERT_ID, DEVICE_ID, RESERVATION_ID);
    }
}