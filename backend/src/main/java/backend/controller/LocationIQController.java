/**
 * LocationIQController.java part of the LocationIQ API integration.
 *
 * This controller class handles HTTP requests related to location searches. It provides an endpoint
 * to search for locations based on a query string and returns a list of location results.
 */

package backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;

import backend.model.LocationIQResult;
import backend.service.LocationIQService;

@RestController
public class LocationIQController {

    private static final String BEARER_PREFIX = "Bearer ";

    private final LocationIQService locationService;

    public LocationIQController(LocationIQService locationService) {
        this.locationService = locationService;
    }

    /**
     * 200 with up to 5 matching cities (possibly none), 400 for a blank or
     * too-long query, 401 without a valid Firebase token, and 502 when
     * LocationIQ is unavailable.
     */
    @GetMapping("/api/locations/search")
    public List<LocationIQResult> searchLocations(
            @RequestParam String query,
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader) {

        verifyFirebaseToken(authorizationHeader);

        try {
            return locationService.searchLocations(query);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    // Throws 401 unless the header holds a valid Firebase ID token.
    private static void verifyFirebaseToken(String authorizationHeader) {
        if (authorizationHeader == null
                || !authorizationHeader.regionMatches(true, 0, BEARER_PREFIX, 0, BEARER_PREFIX.length())) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "A valid Firebase Bearer token is required");
        }

        String idToken = authorizationHeader.substring(BEARER_PREFIX.length()).trim();
        if (idToken.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Firebase ID token is missing");
        }

        try {
            FirebaseAuth.getInstance().verifyIdToken(idToken);
        } catch (FirebaseAuthException e) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Firebase ID token is invalid or expired");
        }
    }
}
