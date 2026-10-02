// All code from Chatgpt
// Context: This file is part of the backend of a Spring Boot application that uses Firebase for authentication. It defines a REST controller that provides an endpoint to test Firebase authentication by verifying an ID token sent in the Authorization header of an HTTP request.
// Summary: The AuthController class defines a single GET endpoint at /api/auth-test that checks for a valid Firebase ID token in the Authorization header. It verifies the token using Firebase Admin SDK and returns a JSON response indicating whether authentication was successful, along with the user's UID if valid. If the token is missing, invalid, or expired, it responds with an HTTP 401 Unauthorized status and an appropriate error message.

package backend; // Places this controller in the same package as FirebaseConfig.

import com.google.firebase.auth.FirebaseAuth; // Provides Firebase Admin authentication functions.
import com.google.firebase.auth.FirebaseAuthException; // Represents Firebase token verification errors.
import com.google.firebase.auth.FirebaseToken; // Holds information decoded from a verified ID token.

import org.springframework.http.HttpStatus; // Provides HTTP status codes such as 401.
import org.springframework.web.bind.annotation.GetMapping; // Maps a method to an HTTP GET request.
import org.springframework.web.bind.annotation.RequestHeader; // Reads a value from an HTTP request header.
import org.springframework.web.bind.annotation.RestController; // Marks this class as a REST API controller.
import org.springframework.web.server.ResponseStatusException; // Lets us return an HTTP error status.

import java.util.Map; // Allows us to return a simple JSON response.

@RestController // Tells Spring that this class handles HTTP requests.
public class AuthController {

    @GetMapping("/api/auth-test") // Creates the GET endpoint at /api/auth-test.
    public Map<String, Object> testAuthentication(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader) { // Reads the Authorization header; allows it to be missing.

        // Reject requests that do not include an Authorization header.
        if (authorizationHeader == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header is required"
            );
        }

        // Make sure the header begins with "Bearer " (case-insensitive).
        if (!authorizationHeader.regionMatches(
                true, 0, "Bearer ", 0, 7)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authorization header must use Bearer token"
            );
        }

        // Remove "Bearer " and any extra whitespace to get the raw ID token.
        String idToken = authorizationHeader.substring(7).trim();

        // Reject a header that contains "Bearer" but no token.
        if (idToken.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Bearer token is missing"
            );
        }

        try {
            // Ask Firebase Admin to verify the ID token.
            // Verification checks that the token is valid for this Firebase project.
            FirebaseToken decodedToken =
                    FirebaseAuth.getInstance().verifyIdToken(idToken);

            // Get the user's UID from the verified token, not from a client-supplied ID.
            String uid = decodedToken.getUid();

            // Return a JSON response showing that authentication succeeded.
            return Map.of(
                    "authenticated", true,
                    "message", "Authentication successful",
                    "uid", uid
            );

        } catch (FirebaseAuthException exception) {
            // Reject expired, invalid, or otherwise unverifiable Firebase tokens.
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Firebase ID token is invalid or expired"
            );
        }
    }
}