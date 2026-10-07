// Context: This class is a Spring REST controller for location-related API requests and responses. It verifies Firebase authentication and uses Firestore for authenticated location data. It also keeps the team's test endpoint for returning sample location data.
// Summary:It verifies Firebase authentication and uses Firestore for authenticated location data, and it also keeps the team's test endpoint for returning sample location data.
// Contains code from ChatGPT

//to do: implement endpoints for get, post, put, delete REST calls
package backend;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

import org.apache.hc.client5.http.ssl.HttpsSupport;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.List;

@RestController
@RequestMapping("/api/locations")
public class LocationController {

    // Gives this controller access to our Firestore operations.
    private final FirestoreService firestoreService;

    // Spring automatically provides the FirestoreService.
    public LocationController(FirestoreService firestoreService) {
        this.firestoreService = firestoreService;
    }

    // Test endpoint from the team's main branch.
    // This returns a sample location without requiring authentication.
    @GetMapping("/test")
    public Location getTestLocation() {

    Location location = new Location(
        "Stillwater",
        "OK",
        "test-place-Id",
        36.1156,
        -97.0584
        );

        return location;
    }

    // Creates a new location for the currently authenticated user.
    @PostMapping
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

            // Get the location information from the request body.
            String placeId = (String) requestBody.get("placeId");
            String cityName = (String) requestBody.get("cityName");
            String stateName = (String) requestBody.get("stateName");
            Object latitudeObject = requestBody.get("latitude");
            Object longitudeObject = requestBody.get("longitude");

            // Make sure all required location fields were provided.
            if (placeId == null ||
                    cityName == null ||
                    stateName == null ||
                    latitudeObject == null ||
                    longitudeObject == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Place ID, city, state, latitude, and longitude are required"
                );
            }

            // Convert latitude and longitude to doubles.
            double latitude = ((Number) latitudeObject).doubleValue();
            double longitude = ((Number) longitudeObject).doubleValue();

            // Save the location under the authenticated user's UID.
            String locationId = firestoreService.createLocation(
                    uid,
                    placeId,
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

    // GET
    @GetMapping 
    public List<Map<String, Object>> getLocations(
        @RequestHeader(value="Authorization", required=false)
        String authorizationHeader
    ){
        // make sure authorization header is provided
        if (authorizationHeader == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header is required"
            );
        }
       // make sure  Authorization header starts with Bearer
      if (!authorizationHeader.regionMatches(
                true, 0, "Bearer ", 0, 7)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header must use Bearer token"
            );
        }
        // trim the "Bearer" and keep only the token
       String idToken = authorizationHeader.substring(7).trim();
       
       // check if token is missing
       if(idToken.isEmpty()) {
        throw new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "Bearer token is missing"
        );
       }

       // decode the valid token and store it
    try {
        FirebaseToken decodedToken =
                FirebaseAuth.getInstance().verifyIdToken(idToken);

        String uid = decodedToken.getUid();

        // access location data through FirestoreService methods and store the result in a list of maps
        List<Map<String, Object>> locations = 
            firestoreService.getLocations(uid);
        
        return locations;
    }

    catch(FirebaseAuthException exception) {
        throw new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "Firebase ID token is invalid or expired"
        );
    }

    catch(Exception exception) {
        throw new ResponseStatusException(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "Could not retrieve the saved locations"
        );
    }
    }
}