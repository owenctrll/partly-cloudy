
package backend;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@Profile("dev")
@RequestMapping("/api/notifications")
public class NotificationTestController {

    private final NotificationService notificationService;

    public NotificationTestController(
            NotificationService notificationService
    ) {
        this.notificationService = notificationService;
    }

    @PostMapping("/test")
    public Map<String, Object> sendTestNotification(
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorizationHeader,

            @RequestBody Map<String, Object> requestBody
    ) {

        // Require a Firebase ID token.
        if (authorizationHeader == null ||
                !authorizationHeader.regionMatches(
                        true, 0, "Bearer ", 0, 7)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Valid Authorization header required"
            );
        }

        String idToken = authorizationHeader.substring(7).trim();

        String uid;

        try {
            uid = FirebaseAuth.getInstance()
                    .verifyIdToken(idToken)
                    .getUid();

        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid Firebase ID token"
            );
        }

        Object locationIdValue = requestBody.get("locationId");

        if (!(locationIdValue instanceof String locationId)
                || locationId.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "locationId is required"
            );
        }

        try {
            return notificationService.sendTestNotification(
                    uid,
                    locationId
            );

        } catch (ResponseStatusException exception) {
            throw exception;

        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not send test notification"
            );
        }
    }
}
