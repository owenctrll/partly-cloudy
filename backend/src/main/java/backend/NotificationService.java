
package backend;

import com.google.firebase.messaging.AndroidConfig;
import com.google.firebase.messaging.AndroidNotification;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.MessagingErrorCode;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.Notification;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class NotificationService {

    private final FirestoreService firestoreService;

    public NotificationService(FirestoreService firestoreService) {
        this.firestoreService = firestoreService;
    }

    // Send a test notification to a user's registered devices.
    public Map<String, Object> sendTestNotification(
            String uid,
            String locationId
    ) throws Exception {

        // Confirm that this location belongs to the user.
        Map<String, Object> location =
                firestoreService.getLocation(uid, locationId);

        String cityName = (String) location.get("cityName");

        // Retrieve devices registered to this user.
        List<Map<String, Object>> devices =
                firestoreService.getRegisteredDevices(uid);

        int successful = 0;
        int failed = 0;

        for (Map<String, Object> device : devices) {

            String token = (String) device.get("fcmToken");

            if (token == null || token.isBlank()) {
                failed++;
                continue;
            }

            // Build the notification expected by React Native.
            Message message = Message.builder()
                    .setToken(token)
                    .setNotification(
                            Notification.builder()
                                    .setTitle("Test Alert for " + cityName)
                                    .setBody("Partly Cloudy test notification")
                                    .build()
                    )
                    .putData("locationId", locationId)
                    .setAndroidConfig(
                            AndroidConfig.builder()
                                    .setPriority(AndroidConfig.Priority.HIGH)
                                    .setNotification(
                                            AndroidNotification.builder()
                                                    .setChannelId("weather_alerts")
                                                    .build()
                                    )
                                    .build()
                    )
                    .build();

            try {
                FirebaseMessaging.getInstance().send(message);
                successful++;

            } catch (FirebaseMessagingException exception) {
                failed++;

                if (exception.getMessagingErrorCode()
                        == MessagingErrorCode.UNREGISTERED) {
                    // We will add stale-token cleanup next.
                    System.out.println(
                            "Unregistered FCM token detected"
                    );
                } else {
                    System.err.println(
                            "FCM send failed: " + exception.getMessage()
                    );
                }
            }
        }

        return Map.of(
                "successful", successful,
                "failed", failed,
                "totalDevices", devices.size()
        );
    }
}
