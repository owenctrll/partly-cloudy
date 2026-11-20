package backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.MessagingErrorCode;

import org.junit.jupiter.api.Test;

import backend.model.WeatherAlert;

import java.time.Duration;
import java.time.Instant;

class NotificationServiceTest {

    private static FirebaseMessagingException fcmError(MessagingErrorCode code) {
        FirebaseMessagingException exception =
                mock(FirebaseMessagingException.class);
        when(exception.getMessagingErrorCode()).thenReturn(code);
        return exception;
    }

    private static FirebaseMessagingException fcmError(
            MessagingErrorCode code, String message) {
        FirebaseMessagingException exception = fcmError(code);
        when(exception.getMessage()).thenReturn(message);
        return exception;
    }

    private static final Instant NOW = Instant.parse("2026-11-19T17:20:00Z");

    private static WeatherAlert alert(String ends, String expires) {
        WeatherAlert alert = new WeatherAlert();
        alert.setEnds(ends);
        alert.setExpires(expires);
        return alert;
    }

    @Test
    void onlyUnregisteredCountsAsADeadToken() {
        assertTrue(NotificationService.isUnregisteredToken(
                fcmError(MessagingErrorCode.UNREGISTERED)));

        // these can be temporary or caused by the message, not the token
        assertFalse(NotificationService.isUnregisteredToken(
                fcmError(MessagingErrorCode.UNAVAILABLE)));
        assertFalse(NotificationService.isUnregisteredToken(
                fcmError(MessagingErrorCode.INVALID_ARGUMENT)));
        assertFalse(NotificationService.isUnregisteredToken(
                new IllegalStateException("not from firebase")));
    }

    @Test
    void deleteDeadDeviceDeletesOnlyThatTokensDevice() throws Exception {
        FirestoreService firestore = mock(FirestoreService.class);
        when(firestore.deleteDeviceIfTokenMatches("uid", "phone", "dead"))
                .thenReturn(true);

        new NotificationService(firestore)
                .deleteDeadDevice("uid", "phone", "dead");

        verify(firestore).deleteDeviceIfTokenMatches("uid", "phone", "dead");
    }

    @Test
    void deleteDeadDeviceSkipsDevicesWithoutAnId() {
        FirestoreService firestore = mock(FirestoreService.class);

        new NotificationService(firestore).deleteDeadDevice("uid", null, "dead");
        new NotificationService(firestore).deleteDeadDevice("uid", " ", "dead");

        verifyNoInteractions(firestore);
    }

    @Test
    void deleteDeadDeviceDoesNotThrowWhenFirestoreFails() throws Exception {
        FirestoreService firestore = mock(FirestoreService.class);
        when(firestore.deleteDeviceIfTokenMatches(any(), any(), any()))
                .thenThrow(new RuntimeException("firestore down"));

        // the alert job keeps sending to other devices after this
        new NotificationService(firestore)
                .deleteDeadDevice("uid", "phone", "dead");
    }

    @Test
    void anInvalidTokenCountsAsDeadButOtherBadMessagesDoNot() {
        assertTrue(NotificationService.isUnregisteredToken(fcmError(
                MessagingErrorCode.INVALID_ARGUMENT,
                "The registration token is not a valid FCM registration token")));

        // a problem with the message itself must never delete devices
        assertFalse(NotificationService.isUnregisteredToken(fcmError(
                MessagingErrorCode.INVALID_ARGUMENT,
                "Request contains an invalid argument.")));
        assertFalse(NotificationService.isUnregisteredToken(fcmError(
                MessagingErrorCode.UNAVAILABLE,
                "not a valid FCM registration token")));
    }

    @Test
    void timeToLiveRunsUntilTheAlertEnds() {
        // the los angeles warning: sent 9:20, ended 9:45 pacific
        assertEquals(Duration.ofMinutes(25), NotificationService.timeToLive(
                alert("2026-11-19T09:45:00-08:00", "2026-11-19T10:00:00-08:00"), NOW));

        // no "ends": expires instead
        assertEquals(Duration.ofMinutes(40), NotificationService.timeToLive(
                alert(null, "2026-11-19T10:00:00-08:00"), NOW));
    }

    @Test
    void timeToLiveIsZeroOnceTheAlertIsOver() {
        assertEquals(Duration.ZERO, NotificationService.timeToLive(
                alert("2026-11-19T09:00:00-08:00", null), NOW));
    }

    @Test
    void timeToLiveFallsBackWhenTheEndIsUnknown() {
        assertEquals(NotificationService.DEFAULT_TIME_TO_LIVE,
                NotificationService.timeToLive(alert(null, null), NOW));
        assertEquals(NotificationService.DEFAULT_TIME_TO_LIVE,
                NotificationService.timeToLive(alert("not a date", null), NOW));
        assertNull(NotificationService.endOf(alert(" ", null)));
    }

    @Test
    void hasEndedOnlyOnceTheEndHasPassed() {
        assertTrue(NotificationService.hasEnded(
                alert("2026-11-19T09:00:00-08:00", null), NOW));
        assertTrue(NotificationService.hasEnded(
                alert("2026-11-19T09:20:00-08:00", null), NOW));
        assertFalse(NotificationService.hasEnded(
                alert("2026-11-19T09:45:00-08:00", null), NOW));

        // without an end time it is still sent, never silently dropped
        assertFalse(NotificationService.hasEnded(alert(null, null), NOW));
    }
}
