
package backend;

import com.google.firebase.messaging.AndroidConfig;
import com.google.firebase.messaging.AndroidNotification;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.MessagingErrorCode;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.Notification;

import org.springframework.stereotype.Service;

import backend.model.WeatherAlert;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;

@Service
public class NotificationService {

    // firestore service for retrieving saved locations and registered devices
    private final FirestoreService firestoreService;

    // constructor for the firestore service
    public NotificationService(FirestoreService firestoreService) {
        this.firestoreService = firestoreService;
    }

    // sends a test notification to a users registered devices
    public Map<String, Object> sendTestNotification(
            String uid,
            String locationId
    ) throws Exception {

        // confirm that the location belongs to the user
        Map<String, Object> location =
                firestoreService.getLocation(uid, locationId);

        String cityName = (String) location.get("cityName");

        // retrieve devices registered to this user
        List<Map<String, Object>> devices =
                firestoreService.getRegisteredDevices(uid);

        int successful = 0;
        int failed = 0;

        // loop through the registered devices
        for (Map<String, Object> device : devices) {

            String token = (String) device.get("fcmToken");

            // skip devices without a valid token value
            if (token == null || token.isBlank()) {
                failed++;
                continue;
            }

            // build the test notification expected by react native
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
                // send the notification through firebase
                FirebaseMessaging.getInstance().send(message);
                successful++;

            } catch (FirebaseMessagingException exception) {
                failed++;

                if (isUnregisteredToken(exception)) {
                    deleteDeadDevice(
                            uid, (String) device.get("deviceId"), token);
                } else {
                    System.err.println(
                            "FCM send failed: " + exception.getMessage());
                }
            }
        }

        return Map.of(
                "successful", successful,
                "failed", failed,
                "totalDevices", devices.size()
        );
    }

    // how long firebase keeps an alert for a phone that is off or offline
    // when nws gives no end time; warnings always have one
    static final Duration DEFAULT_TIME_TO_LIVE = Duration.ofHours(6);

    // true when firebase says the token will never work again: unregistered
    // (the app was uninstalled or its data was cleared) or not a token at
    // all. INVALID_ARGUMENT also covers problems with the message itself,
    // so only the invalid token message counts, never the code alone,
    // or one bad message would delete every device
    public static boolean isUnregisteredToken(Exception exception) {
        if (!(exception instanceof FirebaseMessagingException messagingException)) {
            return false;
        }

        MessagingErrorCode code = messagingException.getMessagingErrorCode();
        if (code == MessagingErrorCode.UNREGISTERED) {
            return true;
        }

        String message = messagingException.getMessage();
        return code == MessagingErrorCode.INVALID_ARGUMENT
                && message != null
                && message.contains("not a valid FCM registration token");
    }

    // when the alert stops being in effect: its "ends" time, or "expires"
    // when nws gives no end. null when neither can be read
    public static Instant endOf(WeatherAlert alert) {
        String end = alert.getEnds() != null ? alert.getEnds() : alert.getExpires();

        if (end == null || end.isBlank()) {
            return null;
        }

        try {
            return OffsetDateTime.parse(end).toInstant();
        } catch (DateTimeParseException exception) {
            return null;
        }
    }

    // true once the alert is over, so it is not worth sending at all
    public static boolean hasEnded(WeatherAlert alert, Instant now) {
        Instant end = endOf(alert);
        return end != null && !end.isAfter(now);
    }

    // how long firebase may hold the alert for a phone that is off or out
    // of signal. Without this firebase keeps it for four weeks, and a
    // warning that ended yesterday arrives looking like a new one
    public static Duration timeToLive(WeatherAlert alert, Instant now) {
        Instant end = endOf(alert);

        if (end == null) {
            return DEFAULT_TIME_TO_LIVE;
        }

        Duration left = Duration.between(now, end);
        return left.isNegative() ? Duration.ZERO : left;
    }

    // removes a device with a dead token so later alerts stop trying it
    // a failure here is only logged, since the next send will try again
    public void deleteDeadDevice(String uid, String deviceId, String token) {

        if (deviceId == null || deviceId.isBlank()) {
            return;
        }

        try {
            boolean deleted = firestoreService.deleteDeviceIfTokenMatches(
                    uid, deviceId, token);

            System.out.println(deleted
                    ? "Deleted device with unregistered FCM token"
                    : "Kept device, its FCM token changed since the send");

        } catch (Exception exception) {
            System.err.println(
                    "Could not delete device with unregistered FCM token: "
                            + exception.getMessage());
        }
    }

    // sends a real nws weather alert to one registered device
    public void sendWeatherAlertToDevice(
            String fcmToken,
            String locationId,
            String cityName,
            WeatherAlert alert
    ) throws FirebaseMessagingException {

        // retrieve the nws event and alert id
        String event = alert.getEvent();
        String alertId = alert.getId();

        // make sure the required notification information exists
        if (fcmToken == null || fcmToken.isBlank()
                || locationId == null || locationId.isBlank()
                || alertId == null || alertId.isBlank()) {

            throw new IllegalArgumentException(
                    "Missing required weather notification information");
        }

        // use a default event name if nws does not provide one
        if (event == null || event.isBlank()) {
            event = "Weather Alert";
        }

        // create the notification title using the event and city
        String title = event + " - " + cityName;

        // use the nws headline as the notification body
        String body = alert.getHeadline();

        if (body == null || body.isBlank()) {
            body = "Open Partly Cloudy to view the weather alert.";
        }

        Instant end = endOf(alert);

        // build the fcm message using the existing android configuration
        Message.Builder builder = Message.builder()
                .setToken(fcmToken)
                .setNotification(
                        Notification.builder()
                                .setTitle(title)
                                .setBody(body)
                                .build()
                )
                // include the saved location for notification navigation
                .putData("locationId", locationId)

                // include the nws alert id for identifying the alert
                .putData("alertId", alertId)

                // the event name, so the app can say which alert ended
                .putData("event", event)

                .setAndroidConfig(
                        AndroidConfig.builder()
                                .setPriority(AndroidConfig.Priority.HIGH)
                                // never deliver it after the alert is over
                                .setTtl(timeToLive(alert, Instant.now()).toMillis())
                                .setNotification(
                                        AndroidNotification.builder()
                                                .setChannelId("weather_alerts")
                                                .build()
                                )
                                .build()
                );

        // when the alert ends, so the app can tell if it is already over
        if (end != null) {
            builder.putData("ends", end.toString());
        }

        Message message = builder.build();

        // send the notification through firebase
        // exceptions are handled by the alert processor
        FirebaseMessaging.getInstance().send(message);
    }
}
