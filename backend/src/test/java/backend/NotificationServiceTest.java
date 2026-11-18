package backend;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.MessagingErrorCode;

import org.junit.jupiter.api.Test;

class NotificationServiceTest {

    private static FirebaseMessagingException fcmError(MessagingErrorCode code) {
        FirebaseMessagingException exception =
                mock(FirebaseMessagingException.class);
        when(exception.getMessagingErrorCode()).thenReturn(code);
        return exception;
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
}
