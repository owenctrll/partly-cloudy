// Context: This class is responsible for connecting to Firestore and performing operations on the database by using the Firestore User ID (UID) to identify the user document. It is marked as a Spring service so that other backend classes can use it.
// Summary: This class connects to Firestore and provides methods for creating
// and retrieving user and saved location data using the Firebase UID.
// All code from ChatGPT - riley

// added get one location - o

package backend;

// Firestore classes used to connect to and access Cloud Firestore.
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.FirestoreOptions;
import com.google.cloud.firestore.QuerySnapshot;
// Represents a document stored in Firestore.
import com.google.cloud.firestore.DocumentSnapshot;

// Allows us to work with asynchronous Firestore operations.
import com.google.api.core.ApiFuture;

// Used to store the user information we will send to Firestore.
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
// Marks this class as a Spring service so other backend classes can use it.
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;
import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentReference;


@Service
public class FirestoreService {

    // Firestore database connection used by this service.
    private final Firestore firestore;

    // Constructor runs when Spring creates the FirestoreService.
    public FirestoreService() {

        // Get the Firestore instance using the Firebase credentials
        // already configured by FirebaseConfig.java.
        this(FirestoreOptions.getDefaultInstance().getService());
    }

    // Constructor allows tests to provide a mocked Firestore instance.
    FirestoreService(Firestore firestore) {
        this.firestore = firestore;
    }

    // Gets a user document from Firestore using the Firebase UID.
    public DocumentSnapshot getUser(String uid) throws Exception {

        // Access the "users" collection and look for the document
        // whose document ID matches the Firebase UID.
        ApiFuture<DocumentSnapshot> future = firestore
                .collection("users")
                .document(uid)
                .get();

        // Wait for Firestore to return the document.
        return future.get();
    }


    // Retrieves all user IDs for automatic weather alert checks.
    public List<String> getAllUserIds() throws Exception {

        QuerySnapshot snapshot = firestore
                .collection("users")
                .get()
                .get();

        List<String> userIds = new ArrayList<>();

        for (DocumentSnapshot document : snapshot.getDocuments()) {
            userIds.add(document.getId());
        }

        return userIds;
    }


    // Creates a basic user document in Firestore.
    public void createUser(
            String uid,
            String email,
            String displayName
    ) throws Exception {

        // Create a map containing the information we want
        // to store in the user's Firestore document.
        Map<String, Object> userData = new HashMap<>();

        // Store the user's email.
        userData.put("email", email);

        // Store the user's display name.
        userData.put("displayName", displayName);

        // Store the user information in:
        // users/{uid}
        firestore.collection("users")
                .document(uid)
                .set(userData)
                .get();
    }


    // Creates a new location for a specific user.
    // Uses the placeId to prevent duplicate saved locations.
    public String createLocation(
            String uid,
            String placeId,
            String cityName,
            String stateName,
            double latitude,
            double longitude
    ) throws Exception {

        // Make sure a valid placeId was provided.
        if (placeId == null || placeId.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Location placeId is required"
            );
        }

        // Generate a consistent document ID from the placeId.
        String locationId = java.util.Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(
                        placeId.trim().getBytes(java.nio.charset.StandardCharsets.UTF_8)
                );

        // Reference the location document.
        var locationReference = firestore
                .collection("users")
                .document(uid)
                .collection("locations")
                .document(locationId);

        // Create a map to hold the location data.
        Map<String, Object> locationData = new HashMap<>();

        locationData.put("placeId", placeId.trim());
        locationData.put("cityName", cityName);
        locationData.put("stateName", stateName);
        locationData.put("latitude", latitude);
        locationData.put("longitude", longitude);

        // Create the document only if it does not already exist.
        // Firestore rejects this operation if the document exists.
        try {
                locationReference.create(locationData).get();
        } catch (java.util.concurrent.ExecutionException e) {
                Throwable cause = e.getCause();

                if (cause instanceof com.google.api.gax.rpc.AlreadyExistsException) {
                        throw new ResponseStatusException(
                                HttpStatus.CONFLICT,
                                "This location has already been saved"
                        );
                }

                 throw e;
        }

        return locationId;
    }


        // Retrieves all locations belonging to a specific user.
        public List<Map<String, Object>> getLocations(
                String uid
        ) throws Exception {

        // Get all documents inside the user's locations collection.
        ApiFuture<QuerySnapshot> future = firestore
                .collection("users")
                .document(uid)
                .collection("locations")
                .get();

        // Wait for Firestore to return the results.
        QuerySnapshot querySnapshot = future.get();

        // Create a list to hold the locations.
        List<Map<String, Object>> locations = new ArrayList<>();

        // Go through each location document.
        for (DocumentSnapshot document : querySnapshot.getDocuments()) {

                // Copy the document's stored fields.
                Map<String, Object> locationData =
                        new HashMap<>(document.getData());

                // Add the Firestore document ID.
                locationData.put("id", document.getId());

                // Add the location to the list.
                locations.add(locationData);
        }

        // Return all of the user's locations.
        return locations;
        }

        // retrieve a saved location given the locatinoId by a verified user.
        public Map<String, Object> getLocation(String uid, String locationId) throws Exception {
        ApiFuture<DocumentSnapshot> future = firestore
                .collection("users")
                .document(uid)
                .collection("locations")
                .document(locationId)
                .get();
        DocumentSnapshot document = future.get();

        if(!document.exists()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Location not found"
                );
        }
        Map<String,Object> locationData =
                new HashMap<>(document.getData());

        locationData.put("id",document.getId());
        return locationData;
}

// delete one location given locationId requested by a verified user.
public void deleteLocation(String uid, String locationId) throws Exception {
        var locationReference = firestore
                .collection("users")
                .document(uid)
                .collection("locations")
                .document(locationId);
        DocumentSnapshot document = locationReference.get().get();

        if(!document.exists()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Location not found"
                );
        }
        locationReference.delete().get();
}

        // Updates an existing saved location.
        public void updateLocation(
            String uid,
            String locationId,
            String placeId,
            String cityName,
            String stateName,
            double latitude,
            double longitude
                ) throws Exception {

                var locationReference = firestore
                        .collection("users")
                        .document(uid)
                        .collection("locations")
                        .document(locationId);

                DocumentSnapshot document = locationReference.get().get();

                if (!document.exists()) {
                    throw new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Location not found"
                     );
                }

                // Make sure the location's placeId is not changed.
                String existingPlaceId = document.getString("placeId");

                if (existingPlaceId != null &&
                        !existingPlaceId.equals(placeId)) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                     "A saved location's placeId cannot be changed"
                    );
                }

                Map<String, Object> locationData = new HashMap<>();
                locationData.put("cityName", cityName);
                locationData.put("stateName", stateName);
                locationData.put("latitude", latitude);
                locationData.put("longitude", longitude);

                locationReference.update(locationData).get();
        }

        // Updates the email and display name on an existing user document.
public void updateUser(String uid, String email, String displayName) throws Exception {
    firestore.collection("users")
            .document(uid)
            .update("email", email, "displayName", displayName)
            .get();
}

// Deletes a user's profile and all of their saved locations.
// Firestore does not delete subcollections automatically,
// so the locations are removed first.
public void deleteUser(String uid) throws Exception {
    var userReference = firestore.collection("users").document(uid);

    // Retrieve all saved locations belonging to the user.
    QuerySnapshot locations = userReference.collection("locations").get().get();

    // Delete each saved location.
    for (DocumentSnapshot location : locations.getDocuments()) {
        location.getReference().delete().get();
    }

    // Retrieve all registered devices belonging to the user.
    QuerySnapshot devices = userReference.collection("devices").get().get();

    // Delete each device and its stored FCM token.
    for (DocumentSnapshot device : devices.getDocuments()) {
        device.getReference().delete().get();
    }

    // Delete the user's main document after its subcollections are cleared.
    userReference.delete().get();
}

// Retrieves notification settings for a user.
public Map<String, Object> getNotificationSettings(String uid) throws Exception {

    // Get the user's Firestore document.
    DocumentSnapshot user = getUser(uid);

    if (!user.exists()) {
        throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "User not found"
        );
    }

    // Retrieve the notification settings stored in the user document.
    Map<String, Object> settings = user.getData() == null
            ? null
            : (Map<String, Object>) user.getData().get("notificationSettings");

    // If the user has no saved settings, return the defaults.
    if (settings == null) {
        settings = new HashMap<>();

        settings.put("enabled", true);
        settings.put("notifyFor", "prepare");

        Map<String, Object> channels = new HashMap<>();
        channels.put("push", true);
        channels.put("email", false);

        settings.put("channels", channels);
        settings.put("locations", new HashMap<String, Boolean>());

        settings.put("favorites", new ArrayList<String>());
        settings.put("favoritesOnly", false);

    } else {
    settings = new HashMap<>(settings);

    // Add defaults for users who saved settings before favorites existed.
        if (!settings.containsKey("favorites")) {
                settings.put("favorites", new ArrayList<String>());
        }

        if (!settings.containsKey("favoritesOnly")) {
                settings.put("favoritesOnly", false);
        }

    if (!settings.containsKey("notifyFor")) {
        String oldSeverity = (String) settings.get("minimumSeverity");

        String notifyFor = switch (oldSeverity == null ? "" : oldSeverity) {
            case "extreme" -> "act";
            case "severe" -> "prepare";
            case "moderate", "minor" -> "aware";
            default -> "prepare";
        };

        settings.put("notifyFor", notifyFor);
    }

    settings.remove("minimumSeverity");
        }

    return settings;
}

// Updates notification settings for a user.
public void updateNotificationSettings(
        String uid,
        Map<String, Object> settings
) throws Exception {

    // Get the user's Firestore document.
    DocumentSnapshot user = getUser(uid);

    if (!user.exists()) {
        throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "User not found"
        );
    }

    // Update only the notificationSettings field.
    firestore.collection("users")
            .document(uid)
            .update("notificationSettings", settings)
            .get();
}

// Register a device for an authenticated user and store the fcm token for sending push notifications.
public void registerDevice(
        String uid,
        String deviceId,
        String fcmToken
) throws Exception {
        DocumentSnapshot user = getUser(uid);

        if(!user.exists()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                );
        }

        Map<String, Object> deviceData = new HashMap<>();

        deviceData.put("fcmToken", fcmToken);
        deviceData.put("platform", "android");
        deviceData.put("updatedAt", com.google.cloud.Timestamp.now());

        firestore.collection("users")
                .document(uid)
                .collection("devices")
                .document(deviceId)
                .set(deviceData)
                .get();
}

// retrieve all registered devices for given uid (user)
public List<Map<String,Object>> getRegisteredDevices(String uid)
        throws Exception {
                QuerySnapshot snapshot = firestore
                        .collection("users")
                        .document(uid)
                        .collection("devices")
                        .get()
                        .get();
        List<Map<String, Object>> devices = new ArrayList();

        for(DocumentSnapshot document : snapshot.getDocuments()) {
                Map<String, Object> deviceData =
                        new HashMap<>(document.getData());

                deviceData.put("deviceId", document.getId());
                devices.add(deviceData);
        }

        return devices;
        }



    // creates a unique document id for each alert, location, and device
private String getSentAlertKey(
            String locationId,
            String alertId,
            String deviceId) throws Exception {

        // combine the location, alert, and device ids
        String value = locationId + "\n" + alertId + "\n" + deviceId;

        // hash the ids because nws alert ids can contain slashes
        byte[] hash = MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8));

        return HexFormat.of().formatHex(hash);
    }

    // retrieves the firestore record for an alert sent to a device
    private DocumentReference getSentAlertDocument(
            String uid,
            String locationId,
            String alertId,
            String deviceId) throws Exception {

        return firestore.collection("users")
                .document(uid)
                .collection("sentAlerts")
                .document(getSentAlertKey(locationId, alertId, deviceId));
    }

    // reserves an alert so multiple checks cannot send it at the same time
    // returns the reservation id, or null if already processed
    public String reserveAlert(
            String uid, String locationId, String alertId, String deviceId)
            throws Exception {

        DocumentReference reference =
                getSentAlertDocument(uid, locationId, alertId, deviceId);

        String reservationId = UUID.randomUUID().toString();

        // reservations expire after 5 minutes if processing is interrupted
        long leaseExpiresAt =
                System.currentTimeMillis() + 5 * 60 * 1000;

        return firestore.runTransaction(transaction -> {

            // check whether this alert already has a record
            DocumentSnapshot document =
                    transaction.get(reference).get();

            if (document.exists()) {

                String status = document.getString("status");
                Long existingLease =
                        document.getLong("leaseExpiresAt");

                // do not send an alert that was already sent
                if ("sent".equals(status)) {
                    return null;
                }

                // do not send an alert another process is handling
                if ("pending".equals(status)
                        && existingLease != null
                        && existingLease > System.currentTimeMillis()) {
                    return null;
                }
            }

            // store the alert and its current reservation
            Map<String, Object> data = new HashMap<>();

            data.put("alertId", alertId);
            data.put("locationId", locationId);
            data.put("deviceId", deviceId);
            data.put("status", "pending");
            data.put("reservationId", reservationId);
            data.put("leaseExpiresAt", leaseExpiresAt);
            data.put("reservedAt", Timestamp.now());
            data.put("expireAt", Timestamp.of(java.util.Date.from(java.time.Instant.now().plus(java.time.Duration.ofDays(7)))));
            
            transaction.set(reference, data);

            return reservationId;

        }).get();
    }

    // marks an alert as sent after firebase accepts the notification
    public boolean markAlertSent(
            String uid,
            String locationId,
            String alertId,
            String deviceId,
            String reservationId) throws Exception {

        DocumentReference reference =
                getSentAlertDocument(uid, locationId, alertId, deviceId);

        return firestore.runTransaction(transaction -> {

            DocumentSnapshot document =
                    transaction.get(reference).get();

            // make sure the reservation still belongs to this process
            if (!document.exists()
                    || !"pending".equals(document.getString("status"))
                    || !reservationId.equals(
                            document.getString("reservationId"))) {
                return false;
            }

            // update the alert record after successful sending
            transaction.update(reference, Map.of(
                    "status", "sent",
                    "sentAt", Timestamp.now()
            ));

            return true;

        }).get();
    }

    // removes a failed reservation so the alert can be retried
    public void releaseAlertReservation(
            String uid,
            String locationId,
            String alertId,
            String deviceId,
            String reservationId) throws Exception {

        DocumentReference reference =
                getSentAlertDocument(uid, locationId, alertId, deviceId);

        firestore.runTransaction(transaction -> {

            DocumentSnapshot document =
                    transaction.get(reference).get();

            // only remove the reservation if it still belongs to us
            if (document.exists()
                    && "pending".equals(document.getString("status"))
                    && reservationId.equals(
                            document.getString("reservationId"))) {

                transaction.delete(reference);
            }

            return null;

        }).get();
    }

    // deletes a device whose fcm token firebase reports as no longer registered
    // the device is kept if the app saved a new token since the send was tried
    // returns true if the device was deleted
    public boolean deleteDeviceIfTokenMatches(
            String uid,
            String deviceId,
            String deadToken) throws Exception {

        DocumentReference reference = firestore.collection("users")
                .document(uid)
                .collection("devices")
                .document(deviceId);

        return firestore.runTransaction(transaction -> {

            DocumentSnapshot document =
                    transaction.get(reference).get();

            if (!document.exists()
                    || !deadToken.equals(document.getString("fcmToken"))) {
                return false;
            }

            transaction.delete(reference);

            return true;

        }).get();
    }

}