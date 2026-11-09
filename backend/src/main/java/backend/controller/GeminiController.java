package backend.controller;

import backend.model.GeminiSummary;
import backend.service.ForecastersTakeService;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * The Forecaster's Take for a location. Returns 401 without a valid Firebase
 * token, 400 for out-of-range coordinates, and 503 when there's no take to
 * show (the app hides the card then).
 */
@RestController
@RequestMapping("/api/ai")
public class GeminiController {

    private final ForecastersTakeService forecastersTakeService;

    public GeminiController(ForecastersTakeService forecastersTakeService) {
        this.forecastersTakeService = forecastersTakeService;
    }

    @GetMapping("/summary")
    public GeminiSummary getSummary(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader,
            @RequestParam double lat,
            @RequestParam double lon) {

        // Verify the Firebase token before processing the request.
        verifyToken(authorizationHeader);

        // Validate the coordinates.
        if (!Double.isFinite(lat) || !Double.isFinite(lon)
                || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid latitude or longitude");
        }

        return forecastersTakeService.getForLocation(lat, lon);
    }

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