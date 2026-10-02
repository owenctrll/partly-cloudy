// Context: This class is a Spring REST controller that provides an API endpoint for retrieving the Firestore user document of the currently authenticated Firebase user. It verifies the Firebase ID token sent in the Authorization header and uses the Firebase UID to look up the corresponding user document in Firestore.
// Summary: This class defines a REST API endpoint that retrieves the Firestore user document for the authenticated Firebase user by verifying the ID token and using the UID to query Firestore.
// All code from ChatGPT

package backend;

// Firebase Authentication classes.
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

// Firestore document class.
import com.google.cloud.firestore.DocumentSnapshot;

// Spring HTTP status codes.
import org.springframework.http.HttpStatus;

// Spring annotations for creating an API controller.
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

// Used to return HTTP errors.
import org.springframework.web.server.ResponseStatusException;

// Used to return the Firestore data as JSON.
import java.util.Map;

@RestController
public class UserController {

    // FirestoreService handles communication with Firestore.
    private final FirestoreService firestoreService;

    // Spring gives this controller the FirestoreService
    // when the application starts.
    public UserController(FirestoreService firestoreService) {
        this.firestoreService = firestoreService;
    }

    // GET /api/user
    //
    // This endpoint returns the Firestore user data
    // belonging to the currently authenticated Firebase user.
    @GetMapping("/api/user")
    public Map<String, Object> getUser(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader) {

        // Make sure the mobile application sent an Authorization header.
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

            // Firebase Admin SDK verifies the ID token.
            FirebaseToken decodedToken =
                    FirebaseAuth.getInstance().verifyIdToken(idToken);

            // Get the Firebase UID from the verified token.
            String uid = decodedToken.getUid();

            // Look for the user's document in:
            //
            // users/{uid}
            //
            // The UID comes from the verified token,
            // not from the mobile application request.
            DocumentSnapshot userDocument =
                    firestoreService.getUser(uid);

            // Check whether the document exists.
            if (!userDocument.exists()) {

                // Return a 404 if the authenticated user
                // does not have a Firestore user document yet.
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User document not found"
                );
            }

            // Return the Firestore document data as JSON.
            return userDocument.getData();

        } catch (FirebaseAuthException exception) {

            // The Firebase ID token could not be verified.
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Firebase ID token is invalid or expired"
            );

        } catch (ResponseStatusException exception) {

            // Pass our intentional HTTP errors through unchanged.
            throw exception;

        } catch (Exception exception) {

            // Handle unexpected Firestore/backend errors.
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not retrieve user data"
            );
        }
    }

    // POST /api/user
    //
    // Creates a Firestore user document for the currently
    // authenticated Firebase user.
    @PostMapping("/api/user")
    public Map<String, Object> createUser(
        @RequestHeader(value = "Authorization", required = false)
        String authorizationHeader,
    
        @RequestBody Map<String, String> requestBody) {

        // Make sure the Authorization header was provided.
        if (authorizationHeader == null) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authorization header is required"
            );
        }

        // Make sure the header uses the Bearer token format.
        if (!authorizationHeader.regionMatches(
            true, 0, "Bearer ", 0, 7)) {

            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authorization header must use Bearer token"
            );
        }

        // Remove "Bearer " from the header.
        String idToken = authorizationHeader.substring(7).trim();

        // Make sure the token is not empty.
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

            // Get the Firebase UID from the verified token.
            String uid = decodedToken.getUid();

            // Get the display name sent by the mobile application.
            String displayName = requestBody.get("displayName");

            // Make sure a display name was provided.
            if (displayName == null || displayName.trim().isEmpty()) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Display name is required"
                );
            }

            // Remove extra spaces from the beginning and end.
            displayName = displayName.trim();

            // Get the user's email from the verified Firebase token.
            String email = decodedToken.getEmail();

            // Create the Firestore user document.
            firestoreService.createUser(
                uid,
                email,
                displayName
            );

            // Return information confirming that the document was created.
            return Map.of(
                "created", true,
                "uid", uid,
                "message", "User created successfully"
            );

        } catch (FirebaseAuthException exception) {

            // The Firebase ID token could not be verified.
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Firebase ID token is invalid or expired"
            );

        } catch (Exception exception) {

            // Handle unexpected Firestore/backend errors.
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not create user"
            );
        }
    }

}