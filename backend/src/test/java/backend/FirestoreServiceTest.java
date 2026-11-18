package backend;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.google.api.core.ApiFuture;
import com.google.api.core.ApiFutures;
import com.google.cloud.firestore.Transaction;
import com.google.cloud.firestore.CollectionReference;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.WriteResult;
import com.google.cloud.firestore.QuerySnapshot;
import com.google.cloud.firestore.QueryDocumentSnapshot;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class FirestoreServiceTest {

    @Mock
    private Firestore firestore;

    @Mock
    private CollectionReference usersCollection;

    @Mock
    private DocumentReference userReference;

    @Mock
    private CollectionReference locationsCollection;

    @Mock
    private CollectionReference devicesCollection;

    @Mock
    private QuerySnapshot locationsSnapshot;

    @Mock
    private QuerySnapshot devicesSnapshot;

    @Mock
    private QueryDocumentSnapshot locationDocument;

    @Mock
    private QueryDocumentSnapshot deviceDocument;

    @Mock
    private DocumentReference locationReference;

    @Mock
    private DocumentReference deviceReference;

    @Mock
    private ApiFuture<QuerySnapshot> locationsFuture;

    @Mock
    private ApiFuture<QuerySnapshot> devicesFuture;

    @Mock
    private ApiFuture<WriteResult> deleteFuture;

    @Test
    void deleteUserDeletesLocationsDevicesAndUserDocument() throws Exception {
        String uid = "test-user";

        FirestoreService firestoreService = new FirestoreService(firestore);

        when(firestore.collection("users")).thenReturn(usersCollection);
        when(usersCollection.document(uid)).thenReturn(userReference);

        when(userReference.collection("locations")).thenReturn(locationsCollection);
        when(locationsCollection.get()).thenReturn(locationsFuture);
        when(locationsFuture.get()).thenReturn(locationsSnapshot);
        when(locationsSnapshot.getDocuments()).thenReturn(List.of(locationDocument));

        when(locationDocument.getReference()).thenReturn(locationReference);
        when(locationReference.delete()).thenReturn(deleteFuture);

        when(userReference.collection("devices")).thenReturn(devicesCollection);
        when(devicesCollection.get()).thenReturn(devicesFuture);
        when(devicesFuture.get()).thenReturn(devicesSnapshot);
        when(devicesSnapshot.getDocuments()).thenReturn(List.of(deviceDocument));

        when(deviceDocument.getReference()).thenReturn(deviceReference);
        when(deviceReference.delete()).thenReturn(deleteFuture);

        when(userReference.delete()).thenReturn(deleteFuture);

        firestoreService.deleteUser(uid);

        InOrder order = inOrder(locationReference, deviceReference, userReference);

        order.verify(locationReference).delete();
        order.verify(deviceReference).delete();
        order.verify(userReference).delete();
    }

    // runs deleteDeviceIfTokenMatches against a device document holding
    // storedToken (null means the device document doesn't exist)
    private boolean deleteDeadDevice(String storedToken, Transaction transaction)
            throws Exception {

        FirestoreService firestoreService = new FirestoreService(firestore);

        when(firestore.collection("users")).thenReturn(usersCollection);
        when(usersCollection.document("test-user")).thenReturn(userReference);
        when(userReference.collection("devices")).thenReturn(devicesCollection);
        when(devicesCollection.document("phone")).thenReturn(deviceReference);

        DocumentSnapshot device = mock(DocumentSnapshot.class);
        when(device.exists()).thenReturn(storedToken != null);
        if (storedToken != null) {
            when(device.getString("fcmToken")).thenReturn(storedToken);
        }
        when(transaction.get(deviceReference))
                .thenReturn(ApiFutures.immediateFuture(device));

        when(firestore.runTransaction(any())).thenAnswer(invocation -> {
            Transaction.Function<?> function = invocation.getArgument(0);
            return ApiFutures.immediateFuture(
                    function.updateCallback(transaction));
        });

        return firestoreService.deleteDeviceIfTokenMatches(
                "test-user", "phone", "dead-token");
    }

    @Test
    void deleteDeviceIfTokenMatchesDeletesTheDeadDevice() throws Exception {
        Transaction transaction = mock(Transaction.class);

        assertTrue(deleteDeadDevice("dead-token", transaction));
        verify(transaction).delete(deviceReference);
    }

    @Test
    void deleteDeviceIfTokenMatchesKeepsADeviceWithANewToken() throws Exception {
        Transaction transaction = mock(Transaction.class);

        // the app re-registered with a fresh token after the failed send
        assertFalse(deleteDeadDevice("fresh-token", transaction));
        verify(transaction, never()).delete(any(DocumentReference.class));
    }

    @Test
    void deleteDeviceIfTokenMatchesIgnoresAMissingDevice() throws Exception {
        Transaction transaction = mock(Transaction.class);

        assertFalse(deleteDeadDevice(null, transaction));
        verify(transaction, never()).delete(any(DocumentReference.class));
    }
}