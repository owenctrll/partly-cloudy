package backend;

import static org.mockito.Mockito.*;

import com.google.api.core.ApiFuture;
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
}