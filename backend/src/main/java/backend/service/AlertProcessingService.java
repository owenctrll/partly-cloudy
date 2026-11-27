package backend.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import backend.FirestoreService;
import backend.NotificationService;
import backend.model.WeatherAlert;

@Service
public class AlertProcessingService {

    // firestore service for retrieving users and saved locations
    private final FirestoreService firestoreService;

    // nws service for retrieving active weather alerts
    private final NwsService nwsService;

    // notification service for sending alerts through firebase
    private final NotificationService notificationService;

    // test user id, left empty unless configured
    @Value("${FCM_TEST_UID:}")
    private String testUid;

    // constructor for the services used by the alert processor
    public AlertProcessingService(
            FirestoreService firestoreService,
            NwsService nwsService,
            NotificationService notificationService) {

        this.firestoreService = firestoreService;
        this.nwsService = nwsService;
        this.notificationService = notificationService;
    }

    // stores the user, saved location, and notification preference
    private record SavedLocation(
            String uid,
            String locationId,
            String cityName,
            String notifyFor) {
    }

    // groups users that have saved the same location
    private static class LocationGroup {

        final double latitude;
        final double longitude;

        final List<SavedLocation> savedLocations = new ArrayList<>();

        LocationGroup(double latitude, double longitude) {
            this.latitude = latitude;
            this.longitude = longitude;
        }
    }

    // true unless "Favorited locations only" is on and this location isn't
    // a favorite; a missing setting counts as off, like in the app
    static boolean favoritesAllow(Map<String, Object> settings, String locationId) {
        if (!Boolean.TRUE.equals(settings.get("favoritesOnly"))) {
            return true;
        }
        return settings.get("favorites") instanceof List<?> favorites
                && favorites.contains(locationId);
    }

    // checks all saved locations without sending notifications
    public void checkAllSavedLocations() {

        try {
            List<String> userIds = firestoreService.getAllUserIds();
            processAlerts(userIds, false, null);

        } catch (Exception e) {
            System.err.println(
                    "Failed to check saved locations: " + e.getMessage());
        }
    }

    // sends eligible alerts only to the configured test user
    public void sendTestUserAlerts() throws Exception {
        sendTestUserAlerts(null);
        }

        // do not allow test sending without a configured user
     public void sendTestUserAlerts(WeatherAlert simulatedAlert) throws Exception {
        if (testUid == null || testUid.isBlank()) {
            throw new IllegalStateException("FCM_TEST_UID must be configured before sending");
        }

        processAlerts(List.of(testUid), true, simulatedAlert);
    }

        // ensures only one alert processing run is active at a time
        private final java.util.concurrent.atomic.AtomicBoolean running =
           new java.util.concurrent.atomic.AtomicBoolean(false);

        public boolean sendAlertsToAllUsers() throws Exception {
                if (!running.compareAndSet(false, true)) {
                        return false;
                 }
                try {
                        List<String> userIds = firestoreService.getAllUserIds();
                        processAlerts(userIds, true, null);
                         return true;
                } finally {
                        running.set(false);
                }
        }

    // retrieves saved locations, checks alerts, and optionally sends fcm
    private void processAlerts(List<String> userIds, boolean sendNotifications, WeatherAlert simulatedAlert) {

        System.out.println("Starting NWS alert check...");

        // stores the unique locations and the users who saved them
        Map<String, LocationGroup> groupedLocations =
                new LinkedHashMap<>();

        // cache registered devices during this processing cycle
        Map<String, List<Map<String, Object>>> devicesByUser =
                new HashMap<>();

        // tokens firebase rejected as unregistered during this cycle,
        // so other alerts in the same run don't try them again
        Set<String> deadTokens = new HashSet<>();

        // loop through each user
        for (String uid : userIds) {

            try {
                // retrieve the users notification settings
                Map<String, Object> settings =
                        firestoreService.getNotificationSettings(uid);

                // skip users with notifications disabled
                if (Boolean.FALSE.equals(settings.get("enabled"))) {
                    continue;
                }

                // check if the push notification channel is enabled
                Object channelsValue = settings.get("channels");

                if (channelsValue instanceof Map<?, ?> channels
                        && Boolean.FALSE.equals(channels.get("push"))) {
                    continue;
                }

                // retrieve the users preferred alert level
                Object preferredLevel = settings.get("notifyFor");

                String notifyFor =
                        preferredLevel instanceof String
                                ? (String) preferredLevel
                                : "prepare";

                // use the default if the stored value is invalid
                if (!notifyFor.equals("act")
                        && !notifyFor.equals("prepare")
                        && !notifyFor.equals("aware")) {
                    notifyFor = "prepare";
                }

                // retrieve this users saved locations
                List<Map<String, Object>> locations =
                        firestoreService.getLocations(uid);

                for (Map<String, Object> location : locations) {

                    String locationId =
                            (String) location.get("id");

                    // check if notifications are disabled for this location
                    Object locationSettings = settings.get("locations");

                    if (locationSettings instanceof Map<?, ?> preferences
                            && Boolean.FALSE.equals(
                                    preferences.get(locationId))) {
                        continue;
                    }

                    // with "Favorited locations only" on, skip locations
                    // the user hasn't starred
                    if (!favoritesAllow(settings, locationId)) {
                        continue;
                    }

                    // retrieve and validate the location coordinates
                    Object latValue = location.get("latitude");
                    Object lonValue = location.get("longitude");

                    if (!(latValue instanceof Number)
                            || !(lonValue instanceof Number)) {
                        continue;
                    }

                    double latitude =
                            ((Number) latValue).doubleValue();

                    double longitude =
                            ((Number) lonValue).doubleValue();

                    if (!Double.isFinite(latitude)
                            || !Double.isFinite(longitude)
                            || latitude < -90 || latitude > 90
                            || longitude < -180 || longitude > 180) {
                        continue;
                    }

                    // use the place id to group matching saved locations
                    String placeId = (String) location.get("placeId");

                    String key;

                    if (placeId != null && !placeId.isBlank()) {
                        key = "place:" + placeId.trim();
                    } else {
                        key = String.format(
                                Locale.US,
                                "coords:%.5f,%.5f",
                                latitude, longitude);
                    }

                    // create a group if this place has not been added
                    LocationGroup group =
                            groupedLocations.computeIfAbsent(
                                    key,
                                    k -> new LocationGroup(
                                            latitude, longitude));

                    // keep track of the user and saved location
                    group.savedLocations.add(
                            new SavedLocation(
                                    uid,
                                    locationId,
                                    (String) location.get("cityName"),
                                    notifyFor));

                }

            } catch (Exception e) {
                // continue processing other users if one fails
                System.err.println(
                        "Failed to retrieve user locations: "
                                + e.getMessage());
            }
        }

        System.out.println(
                "Found " + groupedLocations.size()
                        + " unique saved locations");

        // check nws once for each grouped location
        for (LocationGroup group : groupedLocations.values()) {

            try {
                // retrieve the active nws alerts for this location (from cache if already checked)
                List<WeatherAlert> alerts = simulatedAlert != null ? List.of(simulatedAlert) : nwsService.getActiveAlerts(group.latitude, group.longitude);

                String cityName =
                        group.savedLocations.get(0).cityName();

                System.out.println(
                        "Checked " + cityName
                                + ": " + alerts.size()
                                + " active alerts");

                // loop through each active nws alert
                for (WeatherAlert alert : alerts) {

                    String alertLevel =
                            AlertLevelUtil.getAlertLevel(alert.getEvent());

                    int eligibleLocations = 0;

                    // check which saved locations qualify
                    for (SavedLocation saved : group.savedLocations) {

                        // skip alerts below the users selected level
                        if (!AlertLevelUtil.shouldNotify(
                                alert.getEvent(),
                                saved.notifyFor())) {
                            continue;
                        }

                        eligibleLocations++;

                        // only log alerts when running the normal checker
                        if (!sendNotifications) {

                            System.out.println(
                                    "Eligible notification: "
                                            + alert.getEvent()
                                            + " for " + saved.cityName());
                            continue;
                        }

                        // nws can still list an alert for a few minutes
                        // after it ends; sending it then would announce a
                        // warning that is already over
                        if (NotificationService.hasEnded(alert, Instant.now())) {
                            System.out.println(
                                    "Skipping ended alert: "
                                            + alert.getEvent());
                            continue;
                        }

                        // retrieve the nws alert id for deduplication
                        String alertId = alert.getId();

                        if (alertId == null || alertId.isBlank()) {
                            System.err.println(
                                    "Skipping alert without an id");
                            continue;
                        }

                        try {
                            // retrieve registered devices once per user
                            if (!devicesByUser.containsKey(saved.uid())) {

                                devicesByUser.put(
                                        saved.uid(),
                                        firestoreService.getRegisteredDevices(
                                                saved.uid()));
                            }

                            List<Map<String, Object>> devices =
                                    devicesByUser.get(saved.uid());

                            // send the alert separately to each device
                            for (Map<String, Object> device : devices) {

                                String deviceId =
                                        (String) device.get("deviceId");

                                String fcmToken =
                                        (String) device.get("fcmToken");

                                // skip incomplete device registrations
                                // and devices already found dead this run
                                if (deviceId == null || deviceId.isBlank()
                                        || fcmToken == null
                                        || fcmToken.isBlank()
                                        || deadTokens.contains(fcmToken)) {
                                    continue;
                                }

                                // reserve the alert for this device
                                String reservationId =
                                        firestoreService.reserveAlert(
                                                saved.uid(),
                                                saved.locationId(),
                                                alertId,
                                                deviceId);

                                // skip alerts that are already processed
                                if (reservationId == null) {
                                    System.out.println(
                                            "Skipping duplicate alert");
                                    continue;
                                }

                                // try sending the notification through fcm
                                try {
                                    notificationService.sendWeatherAlertToDevice(
                                            fcmToken,
                                            saved.locationId(),
                                            saved.cityName(),
                                            alert);

                                } catch (Exception e) {

                                    System.err.println(
                                            "FCM send failed: "
                                                    + e.getMessage());

                                    // release the reservation so it can retry
                                    firestoreService.releaseAlertReservation(
                                            saved.uid(),
                                            saved.locationId(),
                                            alertId,
                                            deviceId,
                                            reservationId);

                                    // a dead token will never work, so remove
                                    // the device instead of retrying it forever
                                    if (NotificationService.isUnregisteredToken(e)) {
                                        deadTokens.add(fcmToken);
                                        notificationService.deleteDeadDevice(
                                                saved.uid(), deviceId, fcmToken);
                                    }

                                    continue;
                                }

                                // record successful firebase acceptance
                                try {
                                    boolean markedSent =
                                            firestoreService.markAlertSent(
                                                    saved.uid(),
                                                    saved.locationId(),
                                                    alertId,
                                                    deviceId,
                                                    reservationId);

                                    if (markedSent) {
                                        System.out.println(
                                                "FCM accepted alert: "
                                                        + alert.getEvent()
                                                        + " for "
                                                        + saved.cityName());
                                    } else {
                                        System.err.println(
                                                "FCM accepted alert but reservation "
                                                        + "could not be marked sent");
                                    }

                                } catch (Exception e) {

                                    // do not release after fcm accepted the message
                                    System.err.println(
                                            "FCM accepted alert but Firestore "
                                                    + "update failed: "
                                                    + e.getMessage());
                                }
                            }

                        } catch (Exception e) {
                            System.err.println(
                                    "Failed to process registered devices: "
                                            + e.getMessage());
                        }
                    }

                    System.out.println(
                            "Alert: " + alert.getEvent()
                                    + " | Level: " + alertLevel
                                    + " | Eligible locations: "
                                    + eligibleLocations);
                }

            } catch (Exception e) {
                // continue checking other locations if one request fails
                System.err.println(
                        "Failed to process NWS alerts: "
                                + e.getMessage());
            }
        }

        System.out.println("NWS alert check completed.");
    }
}
