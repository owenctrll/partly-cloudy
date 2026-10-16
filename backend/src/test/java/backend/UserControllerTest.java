package backend;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class UserControllerTest {

    private static final String UID = "uid123";
    private static final String AUTH = "Bearer valid-token";
    private static final String VALID_BODY =
            "{\"username\":\"  Alice \",\"email\":\"Alice@Example.com\"}";

    @Mock FirestoreService firestoreService;
    @Mock FirebaseAuth firebaseAuth;
    @Mock FirebaseToken firebaseToken;
    @Mock DocumentSnapshot snapshot;

    private MockMvc mockMvc;
    private MockedStatic<FirebaseAuth> firebaseAuthStatic;

    @BeforeEach
    void setUp() throws Exception {
        // Standalone setup: no Spring context, no real Firebase needed.
        mockMvc = MockMvcBuilders
                .standaloneSetup(new UserController(firestoreService))
                .build();

        // verifyToken() calls the static FirebaseAuth.getInstance(), so mock it.
        firebaseAuthStatic = Mockito.mockStatic(FirebaseAuth.class);
        firebaseAuthStatic.when(FirebaseAuth::getInstance).thenReturn(firebaseAuth);

        lenient().when(firebaseAuth.verifyIdToken("valid-token")).thenReturn(firebaseToken);
        lenient().when(firebaseToken.getUid()).thenReturn(UID);
    }

    @AfterEach
    void tearDown() {
        // Static mocks are thread-local and must be closed.
        firebaseAuthStatic.close();
    }

    // ---------- /test ----------

    @Test
    void testEndpoint_returnsSampleUser_withoutAuth() throws Exception {
        mockMvc.perform(get("/api/users/test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("testuser"))
                .andExpect(jsonPath("$.email").value("test@example.com"));
    }

    // ---------- token verification (shared by every endpoint) ----------

    @Test
    void missingAuthHeader_returns401() throws Exception {
        mockMvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void nonBearerHeader_returns401() throws Exception {
        mockMvc.perform(get("/api/users/me").header("Authorization", "Basic abc123"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void emptyBearerToken_returns401() throws Exception {
        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer    "))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidOrExpiredToken_returns401() throws Exception {
        FirebaseAuthException authException = Mockito.mock(FirebaseAuthException.class);
        when(firebaseAuth.verifyIdToken("bad-token")).thenThrow(authException);

        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer bad-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void bearerPrefix_isCaseInsensitive() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(true);
        when(snapshot.getData()).thenReturn(Map.of("username", "alice"));

        mockMvc.perform(get("/api/users/me").header("Authorization", "bearer valid-token"))
                .andExpect(status().isOk());
    }

    // ---------- POST /api/users ----------

    @Test
    void createUser_success_savesNormalizedValues() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(false);

        mockMvc.perform(post("/api/users")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(true))
                .andExpect(jsonPath("$.userId").value(UID));

        // Adjust expected values if your User class normalizes differently.
        verify(firestoreService).createUser(UID, "alice@example.com", "Alice");
    }

    @Test
    void createUser_missingFields_returns400() throws Exception {
        mockMvc.perform(post("/api/users")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"alice\"}"))
                .andExpect(status().isBadRequest());

        verify(firestoreService, never()).createUser(anyString(), anyString(), anyString());
    }

    @Test
    void createUser_invalidEmail_returns400() throws Exception {
        mockMvc.perform(post("/api/users")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"alice\",\"email\":\"not-an-email\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createUser_profileAlreadyExists_returns409() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(true);

        mockMvc.perform(post("/api/users")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isConflict());

        verify(firestoreService, never()).createUser(anyString(), anyString(), anyString());
    }

    @Test
    void createUser_firestoreFailure_returns500() throws Exception {
        when(firestoreService.getUser(UID)).thenThrow(new RuntimeException("Firestore down"));

        mockMvc.perform(post("/api/users")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void createUser_noBody_returns400() throws Exception {
        mockMvc.perform(post("/api/users").header("Authorization", AUTH))
                .andExpect(status().isBadRequest());
    }

    // ---------- GET /api/users/me ----------

    @Test
    void getCurrentUser_success_returnsDataWithId() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(true);
        when(snapshot.getData()).thenReturn(Map.of("username", "alice", "email", "a@b.com"));

        mockMvc.perform(get("/api/users/me").header("Authorization", AUTH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(UID))
                .andExpect(jsonPath("$.username").value("alice"));
    }

    @Test
    void getCurrentUser_notFound_returns404() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(false);

        mockMvc.perform(get("/api/users/me").header("Authorization", AUTH))
                .andExpect(status().isNotFound());
    }

    @Test
    void getCurrentUser_firestoreFailure_returns500() throws Exception {
        when(firestoreService.getUser(UID)).thenThrow(new RuntimeException("boom"));

        mockMvc.perform(get("/api/users/me").header("Authorization", AUTH))
                .andExpect(status().isInternalServerError());
    }

    // ---------- PUT /api/users/me ----------

    @Test
    void updateCurrentUser_success() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(true);

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.updated").value(true));

        verify(firestoreService).updateUser(UID, "alice@example.com", "Alice");
    }

    @Test
    void updateCurrentUser_missingFields_returns400() throws Exception {
        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"a@b.com\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void updateCurrentUser_notFound_returns404() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(false);

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isNotFound());

        verify(firestoreService, never()).updateUser(anyString(), anyString(), anyString());
    }

    // ---------- DELETE /api/users/me ----------

    @Test
    void deleteCurrentUser_success() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(true);

        mockMvc.perform(delete("/api/users/me").header("Authorization", AUTH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deleted").value(true));

        verify(firestoreService).deleteUser(UID);
    }

    @Test
    void deleteCurrentUser_notFound_returns404() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(false);

        mockMvc.perform(delete("/api/users/me").header("Authorization", AUTH))
                .andExpect(status().isNotFound());

        verify(firestoreService, never()).deleteUser(any());
    }

    @Test
    void deleteCurrentUser_firestoreFailure_returns500() throws Exception {
        when(firestoreService.getUser(UID)).thenReturn(snapshot);
        when(snapshot.exists()).thenReturn(true);
        Mockito.doThrow(new RuntimeException("boom")).when(firestoreService).deleteUser(UID);

        mockMvc.perform(delete("/api/users/me").header("Authorization", AUTH))
                .andExpect(status().isInternalServerError());
    }
}