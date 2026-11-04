
package backend.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Service;

import backend.FirestoreService;
import backend.model.WeatherAlert;

@Service
public class AlertProcessingService {

    // firestore service for retrieving users and saved locations
    private final FirestoreService firestoreService;

    // nws service for retrieving active weather alerts
    private final NwsService nwsService;

    // constructor for the services used by the alert processor
    public AlertProcessingService(
            FirestoreService firestoreService,
            NwsService nwsService) {

        this.firestoreService = firestoreService;
        this.nwsService = nwsService;
    }

    // stores the user, saved location, and their preferred alert level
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

    // checks active nws alerts for each unique saved location
    public void checkAllSavedLocations() {

        System.out.println("Starting automatic NWS alert check...");

        // stores each unique location and the users who saved it
        Map<String, LocationGroup> groupedLocations =
                new LinkedHashMap<>();

        try {
            // retrieve all user ids from firestore
            List<String> userIds = firestoreService.getAllUserIds();

            // loop through each user
            for (String uid : userIds) {

                try {
                    // retrieve the users saved notification settings
                    Map<String, Object> settings =
                            firestoreService.getNotificationSettings(uid);

                    // skip users that have notifications disabled
                    if (Boolean.FALSE.equals(settings.get("enabled"))) {
                        continue;
                    }

                    // retrieve the users notification channels
                    Object channelsValue = settings.get("channels");

                    // skip users that have push notifications disabled
                    if (channelsValue instanceof Map<?, ?> channels
                            && Boolean.FALSE.equals(channels.get("push"))) {
                        continue;
                    }

                    // retrieve the users preferred alert level
                    String notifyFor = (String) settings.getOrDefault(
                            "notifyFor", "prepare");

                    // use the default if no valid preference is stored
                    if (notifyFor == null ||
                            (!notifyFor.equals("act")
                                    && !notifyFor.equals("prepare")
                                    && !notifyFor.equals("aware"))) {
                        notifyFor = "prepare";
                    }

                    // retrieve the users saved locations
                    List<Map<String, Object>> locations =
                            firestoreService.getLocations(uid);

                    // loop through each saved location
                    for (Map<String, Object> location : locations) {

                        // retrieve the saved location document id
                        String locationId =
                                (String) location.get("id");

                        // retrieve the users individual location preferences
                        Object locationSettings = settings.get("locations");

                        // skip locations that have notifications disabled
                        if (locationSettings instanceof Map<?, ?> locationPreferences
                                && Boolean.FALSE.equals(
                                        locationPreferences.get(locationId))) {
                            continue;
                        }

                        // retrieve the location coordinates
                        Object latValue = location.get("latitude");
                        Object lonValue = location.get("longitude");

                        // skip locations without numeric coordinates
                        if (!(latValue instanceof Number)
                                || !(lonValue instanceof Number)) {
                            continue;
                        }

                        double latitude =
                                ((Number) latValue).doubleValue();

                        double longitude =
                                ((Number) lonValue).doubleValue();

                        // make sure coordinates are valid
                        if (!Double.isFinite(latitude)
                                || !Double.isFinite(longitude)
                                || latitude < -90 || latitude > 90
                                || longitude < -180 || longitude > 180) {
                            continue;
                        }

                        // retrieve the place id used to identify locations
                        String placeId = (String) location.get("placeId");

                        // use coordinates if the location has no place id
                        String key;

                        if (placeId != null && !placeId.isBlank()) {
                            key = "place:" + placeId.trim();
                        } else {
                            key = String.format(
                                    Locale.US,
                                    "coords:%.5f,%.5f",
                                    latitude, longitude);
                        }

                        // create a group if the location is not already stored
                        LocationGroup group =
                                groupedLocations.computeIfAbsent(
                                        key,
                                        k -> new LocationGroup(
                                                latitude, longitude));

                        // store the user, location id, city, and alert preference
                        group.savedLocations.add(
                                new SavedLocation(
                                        uid,
                                        locationId,
                                        (String) location.get("cityName"),
                                        notifyFor));
                    }

                } catch (Exception e) {
                    // continue checking other users if one fails
                    System.err.println(
                            "Failed to retrieve saved locations: "
                                    + e.getMessage());
                }
            }

        } catch (Exception e) {
            // handle errors when retrieving users
            System.err.println(
                    "Failed to retrieve users: " + e.getMessage());
            return;
        }

        // print the number of unique locations found
        System.out.println(
                "Found " + groupedLocations.size()
                        + " unique saved locations");

        // request active alerts once for each unique location
        for (LocationGroup group : groupedLocations.values()) {

            try {
                List<WeatherAlert> alerts =
                        nwsService.getActiveAlerts(
                                group.latitude,
                                group.longitude);

                String cityName =
                        group.savedLocations.get(0).cityName();

                // print the location and number of active alerts
                System.out.println(
                        "Checked " + cityName
                                + ": " + alerts.size()
                                + " active alerts");

                // loop through any alerts detected for this location
                for (WeatherAlert alert : alerts) {

                    // determine the alert level based on its nws event name
                    String alertLevel =
                            AlertLevelUtil.getAlertLevel(alert.getEvent());

                    int eligibleLocations = 0;

                    // check each users notification preference for this alert
                    for (SavedLocation saved : group.savedLocations) {

                        // skip users whose preferred level excludes this alert
                        if (!AlertLevelUtil.shouldNotify(
                                alert.getEvent(),
                                saved.notifyFor())) {
                            continue;
                        }

                        eligibleLocations++;

                        // print the locations that would receive a notification
                        System.out.println(
                                "Eligible notification: "
                                        + alert.getEvent()
                                        + " for " + saved.cityName());
                    }

                    // print the alert level and number of eligible locations
                    System.out.println(
                            "Alert: " + alert.getEvent()
                                    + " | Level: " + alertLevel
                                    + " | Eligible locations: "
                                    + eligibleLocations);
                }

            } catch (Exception e) {
                // one failed nws request should not stop the other checks
                System.err.println(
                        "Failed to retrieve NWS alerts: "
                                + e.getMessage());
            }
        }

        System.out.println("NWS alert check completed.");
    }
}
