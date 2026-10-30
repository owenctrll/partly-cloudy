/**
 * LocationController.java part of the LocationIQ API integration.
 * 
 * This controller class handles HTTP requests related to location searches. It provides an endpoint
 * to search for locations based on a query string and returns a list of location results.
 */

package backend.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import backend.model.LocationIQResult;
import backend.service.LocationIQService;

// Imports for Firebase Auth
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.server.ResponseStatusException;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;

@RestController
public class LocationIQController {

    private final LocationIQService locationService;

    public LocationIQController(LocationIQService locationService) {
        this.locationService = locationService;
    }

    @GetMapping("/api/locations/search")
    public List<LocationIQResult> searchLocations(
        @RequestParam String query,
        @RequestHeader(value = "Authorization", required = false)
        String authorizationHeader) {

        // Make sure the request includes a Firebase ID token.
        if (authorizationHeader == null ||
            !authorizationHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "A valid Firebase Bearer token is required"
            );
        }

        String idToken = authorizationHeader.substring(7).trim();

        if (idToken.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Firebase ID token is missing"
            );
        }

        try {
            // Verify the Firebase token.
            FirebaseAuth.getInstance().verifyIdToken(idToken);

            // Search for locations after authentication succeeds.
            return locationService.searchLocations(query);

        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Firebase ID token is invalid or expired"
            );
        }
    }
}
