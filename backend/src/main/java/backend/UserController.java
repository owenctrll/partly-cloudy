// Context: This class is a Spring REST controller that provides an API endpoint for retrieving the Firestore user document of the currently authenticated Firebase user. It verifies the Firebase ID token sent in the Authorization header and uses the Firebase UID to look up the corresponding user document in Firestore.
// Summary: This class defines a REST API endpoint that retrieves the Firestore user document for the authenticated Firebase user by verifying the ID token and using the UID to query Firestore.
// Code help from Claude

package backend;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.cloud.firestore.DocumentSnapshot;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;
import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    // Gives this controller access to our Firestore operations.
    private final FirestoreService firestoreService;

    // Spring automatically provides the FirestoreService.
    public UserController(FirestoreService firestoreService) {
        this.firestoreService = firestoreService;
    }

    // Test endpoint that returns a sample user without requiring authentication.
    // Returns a Map instead of a User object so passwordHash is never serialized.
    @GetMapping("/test")
    public Map<String, Object> getTestUser() {
        return Map.of(
                "username", "testuser",
                "email", "test@example.com"
        );
    }

    // Creates the profile for the currently authenticated user.
    // Firebase Auth owns the password, so no password is accepted here.
    @PostMapping
    public Map<String, Object> createUser(

            // Gets the Firebase ID token from the Authorization header.
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader,

            // Gets the profile information sent by the mobile app.
            @RequestBody Map<String, Object> requestBody
    ) {

        String uid = verifyToken(authorizationHeader);

        try {

            String username = (String) requestBody.get("username");
            String email = (String) requestBody.get("email");

            if (username == null || email == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Username and email are required"
                );
            }

            // Reuse the User class validation (trims, lowercases email, checks format).
            User validated = buildValidatedUser(username, email);

            // A user should only have one profile.
            if (firestoreService.getUser(uid).exists()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "A profile already exists for this user"
                );
            }

            // FirestoreService.createUser takes (uid, email, displayName).
            firestoreService.createUser(uid, validated.getEmail(), validated.getUsername());


            return Map.of(
                    "created", true,
                    "userId", uid,
                    "message", "User created successfully"
            );

        } catch (ResponseStatusException exception) {

            // Pass our intentional HTTP errors back to the client.
            throw exception;

        } catch (Exception exception) {

            // Handle unexpected Firestore/server errors.
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not create user"
            );
        }
    }

    // GET the profile of the requesting user.
    // Uses /me so the user id always comes from the verified token,
    // never from a value the client can change in the URL.
    @GetMapping("/me")
    public Map<String, Object> getCurrentUser(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader
    ) {

        String uid = verifyToken(authorizationHeader);

        try {


            DocumentSnapshot snapshot = firestoreService.getUser(uid);

            if (!snapshot.exists()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No profile found for this user"
                );
            }

            Map<String, Object> user = new HashMap<>(snapshot.getData());
            user.put("id", uid);
            return user;
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not retrieve the user"
            );
        }
    }

    // Updates the username and email of the requesting user.
    @PutMapping("/me")
    public Map<String, Object> updateCurrentUser(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader,
            @RequestBody Map<String, Object> requestBody
    ) {

        String uid = verifyToken(authorizationHeader);

        try {

            String username = (String) requestBody.get("username");
            String email = (String) requestBody.get("email");

            if (username == null || email == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Username and email are required"
                );
            }

            User validated = buildValidatedUser(username, email);

            DocumentSnapshot snapshot = firestoreService.getUser(uid);
            if (!snapshot.exists()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No profile found for this user"
                );
            }

            firestoreService.updateUser(uid, validated.getEmail(), validated.getUsername());

            return Map.of(
                    "updated", true,
                    "message", "User updated successfully"
            );

        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not update user"
            );
        }
    }

    // Deletes the requesting user's profile.
    // FirestoreService.deleteUser should also delete the user's saved locations.
    @DeleteMapping("/me")
    public Map<String, Object> deleteCurrentUser(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader
    ) {

        String uid = verifyToken(authorizationHeader);

        try {

            DocumentSnapshot snapshot = firestoreService.getUser(uid);
            if (!snapshot.exists()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No profile found for this user"
                );
            }

            firestoreService.deleteUser(uid);

            return Map.of(
                    "deleted", true,
                    "message", "User deleted successfully"
            );

        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not delete user"
            );
        }
    }

    // Retrieves notification settings for the authenticated user.
    @GetMapping("/me/notification-settings")
    public Map<String, Object> getNotificationSettings(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader
    ) {
        String uid = verifyToken(authorizationHeader);

        try {
            return firestoreService.getNotificationSettings(uid);

        } catch (ResponseStatusException exception) {
            throw exception;

        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not retrieve notification settings"
            );
        }
    }

        // Updates notification settings for the authenticated user.
    @PutMapping("/me/notification-settings")
    public Map<String, Object> updateNotificationSettings(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader,
            @RequestBody Map<String, Object> requestBody
    ) {
        String uid = verifyToken(authorizationHeader);

        try {
            // Validate the settings before saving them.
            if (!(requestBody.get("enabled") instanceof Boolean)
                || !(requestBody.get("notifyFor") instanceof String)
                || !(requestBody.get("channels") instanceof Map<?, ?>)
                || !(requestBody.get("locations") instanceof Map<?, ?>)
                || !(requestBody.get("favorites") instanceof List<?>)
                || !(requestBody.get("favoritesOnly") instanceof Boolean)) {

                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid notification settings"
                );
            }

            Map<?, ?> channels = (Map<?, ?>) requestBody.get("channels");
            Map<?, ?> locations = (Map<?, ?>) requestBody.get("locations");
            List<?> favorites = (List<?>) requestBody.get("favorites");

            if (!(channels.get("push") instanceof Boolean)
                    || !(channels.get("email") instanceof Boolean)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid notification channels"
                );
            }

            for (Map.Entry<?, ?> entry : locations.entrySet()) {
                if (!(entry.getKey() instanceof String)
                        || !(entry.getValue() instanceof Boolean)) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Invalid location notification settings"
                    );
                }
            }

            // Make sure every favorite is a valid location ID.
            for (Object favorite : favorites) {
                if (!(favorite instanceof String)
                        || ((String) favorite).isBlank()) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Invalid favorite location ID"
                    );
                }
            }

           String notifyFor = (String) requestBody.get("notifyFor");

            // Check that the alert level matches the frontend's supported values.
            if (!notifyFor.equals("act")
                    && !notifyFor.equals("prepare")
                    && !notifyFor.equals("aware")) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Unsupported notification alert level"
                );
            }
            
            firestoreService.updateNotificationSettings(uid, requestBody);

            return Map.of(
                    "updated", true,
                    "message", "Notification settings updated successfully"
            );

        } catch (ResponseStatusException exception) {
            throw exception;

        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not update notification settings"
            );
        }
    }

    //Register an android device to receivce FCM push notifications.
    @PostMapping("/me/device-token")
    public Map<String, Object> registerDevice(
        @RequestHeader(value = "Authorization", required = false)
        String authorizationHeader,
        @RequestBody Map<String, Object> requestBody
    ){
        String uid = verifyToken(authorizationHeader);

        try{
            //Get device information sent by react native
            Object deviceIdValue = requestBody.get("deviceId");
            Object fcmTokenValue = requestBody.get("fcmToken");

            //validate the rquest body
            if(!(deviceIdValue instanceof String) || !(fcmTokenValue instanceof String)) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Device ID and FCM token are required"
                );
            }

            String deviceId = ((String) deviceIdValue).trim();
            String fcmToken = ((String) fcmTokenValue).trim();

            if(deviceId.isEmpty() || fcmToken.isEmpty() || deviceId.contains("/") || deviceId.equals(".") || deviceId.equals("..")) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid device ID or FCM token"
                );
            }
            //save the device registration in firebase
            firestoreService.registerDevice(uid, deviceId, fcmToken);

            // return a success response
            return Map.of("registered",true,"message","Device registered successfully");
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception){
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not register device"
            );
        }
    }

    // Uses the User class constructor to validate and normalize input.
    // The passwordHash is null because Firebase Auth handles passwords,
    // and this object is never saved - only its cleaned values are used.
    private User buildValidatedUser(String username, String email) {
        try {
            return new User(username, email, null);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    exception.getMessage()
            );
        }
    }

    // Same token check as LocationController.
    // Consider moving this into a shared class so both controllers use one copy.
    private String verifyToken(String authorizationHeader) {
        if (authorizationHeader == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header is required"
            );
        }
        if (!authorizationHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header must use Bearer token"
            );
        }

        String idToken = authorizationHeader.substring(7).trim();

        if (idToken.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Token must not be missing"
            );
        }
        try {
            FirebaseToken decodedToken =
                    FirebaseAuth.getInstance().verifyIdToken(idToken);

            return decodedToken.getUid();
        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Firebase ID token is invalid or expired"
            );
        }
    }
}