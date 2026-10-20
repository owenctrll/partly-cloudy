// Context: This class is a Spring REST controller for location-related API requests and responses. It verifies Firebase authentication and uses Firestore for authenticated location data. It also keeps the team's test endpoint for returning sample location data.
// Summary:It verifies Firebase authentication and uses Firestore for authenticated location data, and it also keeps the team's test endpoint for returning sample location data.
// Contains code from ChatGPT

//to do: implement endpoints for get, post, put, delete REST calls
package backend;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

import org.apache.tomcat.util.http.parser.Authorization;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ResponseStatus;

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

        String uid = verifyToken(authorizationHeader);
        try{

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

        }catch (ResponseStatusException exception) {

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

    // Deletes a saved location belonging to the authenticated user.
    @DeleteMapping("/{locationId}")
    public ResponseEntity<Void> deleteLocation(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader,
            @PathVariable String locationId
    ) {
        // Verify the Firebase token and get the user's UID.
        String uid = verifyToken(authorizationHeader);

        try {
            // Delete the location from the authenticated user's Firestore data.
            firestoreService.deleteLocation(uid, locationId);

            // Return HTTP 204 when deletion succeeds.
            return ResponseEntity.noContent().build();

        } catch (ResponseStatusException exception) {
            // Preserve errors such as a location not being found.
            throw exception;

        } catch (Exception exception) {
            // Report unexpected deletion errors.
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not delete the saved location"
            );
        }
    }

    // GET all locations for the requesting user
    @GetMapping
    public List<Map<String, Object>> getLocations(
        @RequestHeader(value="Authorization", required=false)
        String authorizationHeader
    ){
        String uid = verifyToken(authorizationHeader);
        try {
            return firestoreService.getLocations(uid);
        } catch(Exception exception){
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not retrieve the saved locations"
            );
    }
    }

    @GetMapping("/{locationId}")
    public Map<String, Object> getLocation(
        @RequestHeader(value = "Authorization", required = false)
        String authorizationHeader,
        @PathVariable  String locationId
    ){
        String uid = verifyToken(authorizationHeader);

        try {
            return firestoreService.getLocation(uid,locationId);
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not retrieve the saved location"
            );
        }
    }

@PutMapping("/{locationId}")
    public Map<String, Object> updateLocation(
        @RequestHeader(value = "Authorization", required = false)
        String authorizationHeader,
        @PathVariable String locationId,
        @RequestBody Map<String, Object> requestBody
    ) {
        String uid = verifyToken(authorizationHeader);

        try {
            // Get the updated location information from the request body.
            String placeId = (String) requestBody.get("placeId");
            String cityName = (String) requestBody.get("cityName");
            String stateName = (String) requestBody.get("stateName");
            Object latitudeObject = requestBody.get("latitude");
            Object longitudeObject = requestBody.get("longitude");

            // Make sure all required fields were provided.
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
            if (!(latitudeObject instanceof Number) ||
                    !(longitudeObject instanceof Number)) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Latitude and longitude must be numbers"
                );
            }

            double latitude = ((Number) latitudeObject).doubleValue();
            double longitude = ((Number) longitudeObject).doubleValue();

            // Update the location in Firestore.
            firestoreService.updateLocation(
                uid,
                locationId,
                placeId,
                cityName,
                stateName,
                latitude,
                longitude
            );

            // Return a success response.
            return Map.of(
                "updated", true,
                "locationId", locationId,
                "message", "Location updated successfully"
            );

        } catch (ResponseStatusException exception) {
            throw exception;

        } catch (Exception exception) {
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not update location"
            );
        }
    }

    private String verifyToken(String authorizationHeader){
        if(authorizationHeader == null){
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authorization header is required"
            );
        }
        if(!authorizationHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authorization header must use Bearer token"
            );
        }

        String idToken = authorizationHeader.substring(7).trim();

        if(idToken.isEmpty()){
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Token must not be missing"
            );
        }
        try {
            FirebaseToken decodedToken =
                FirebaseAuth.getInstance().verifyIdToken(idToken);

            return decodedToken.getUid();
        } catch(FirebaseAuthException exception){
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Firebase ID token is invalid or expired"
            );
        }
    }
}