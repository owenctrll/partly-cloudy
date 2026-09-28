// Context: This class is a Spring REST controller that provides an API endpoint for creating a new location document in Firestore for the currently authenticated Firebase user. It verifies the Firebase ID token sent in the Authorization header and uses the Firebase UID to associate the new location with the user.
// Summary: This class defines a REST API endpoint that creates a new location document in Firestore for the authenticated Firebase user by verifying the ID token and using the UID to save the location data.
// All code from ChatGPT

package backend;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
public class LocationController {

    // Gives this controller access to our Firestore operations.
    private final FirestoreService firestoreService;

    // Spring automatically provides the FirestoreService.
    public LocationController(FirestoreService firestoreService) {
        this.firestoreService = firestoreService;
    }

    // Creates a new location for the currently authenticated user.
    @PostMapping("/api/locations")
    public Map<String, Object> createLocation(

            // Gets the Firebase ID token from the Authorization header.
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader,

            // Gets the location information sent by the mobile app.
            @RequestBody Map<String, Object> requestBody
    ) {

        // Make sure the Authorization header was provided.
        if (authorizationHeader == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header is required"
            );
        }

        // Make sure the Authorization header starts with "Bearer ".
        if (!authorizationHeader.regionMatches(
                true, 0, "Bearer ", 0, 7)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header must use Bearer token"
            );
        }

        // Remove "Bearer " and keep only the Firebase ID token.
        String idToken = authorizationHeader.substring(7).trim();

        // Make sure a token was actually provided.
        if (idToken.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Bearer token is missing"
            );
        }

        try {

            // Verify the Firebase ID token.
            FirebaseToken decodedToken =
                    FirebaseAuth.getInstance().verifyIdToken(idToken);

            // Get the UID from the verified token.
            String uid = decodedToken.getUid();

            // Get the city from the request body.
            String cityName = (String) requestBody.get("cityName");

            // Get the state from the request body.
            String stateName = (String) requestBody.get("stateName");

            // Get the latitude from the request body.
            Object latitudeObject = requestBody.get("latitude");

            // Get the longitude from the request body.
            Object longitudeObject = requestBody.get("longitude");

            // Make sure all required location fields were provided.
            if (cityName == null ||
                    stateName == null ||
                    latitudeObject == null ||
                    longitudeObject == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "City, state, latitude, and longitude are required"
                );
            }

            // Convert latitude to a double.
            double latitude = ((Number) latitudeObject).doubleValue();

            // Convert longitude to a double.
            double longitude = ((Number) longitudeObject).doubleValue();

            // Save the location under the authenticated user's UID.
            String locationId = firestoreService.createLocation(
                    uid,
                    cityName,
                    stateName,
                    latitude,
                    longitude
            );

            // Return information about the newly created location.
            return Map.of(
                    "created", true,
                    "locationId", locationId,
                    "message", "Location created successfully"
            );

        } catch (FirebaseAuthException exception) {

            // The Firebase token could not be verified.
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Firebase ID token is invalid or expired"
            );

        } catch (ResponseStatusException exception) {

            // Pass our intentional HTTP errors back to the client.
            throw exception;

        } catch (Exception exception) {

            // Handle unexpected Firestore/server errors.
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not create location"
            );
        }
    }
}