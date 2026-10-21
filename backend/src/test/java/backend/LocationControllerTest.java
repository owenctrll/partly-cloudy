package backend;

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
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class LocationControllerTest {

    private static final String UID = "uid123";
    private static final String AUTH = "Bearer valid-token";
    private static final String LOCATION_ID = "location123";
    private static final String VALID_BODY = """
            {
                "placeId": "test-place-id",
                "cityName": "Stillwater",
                "stateName": "OK",
                "latitude": 36.1156,
                "longitude": -97.0584
            }
            """;

    @Mock FirestoreService firestoreService;
    @Mock FirebaseAuth firebaseAuth;
    @Mock FirebaseToken firebaseToken;

    private MockMvc mockMvc;
    private MockedStatic<FirebaseAuth> firebaseAuthStatic;

    @BeforeEach
    void setUp() throws Exception {
        // Test the controller without starting Spring Boot or connecting to Firebase.
        mockMvc = MockMvcBuilders.standaloneSetup(new LocationController(firestoreService)).build();
        firebaseAuthStatic = Mockito.mockStatic(FirebaseAuth.class);
        firebaseAuthStatic.when(FirebaseAuth::getInstance).thenReturn(firebaseAuth);
        lenient().when(firebaseAuth.verifyIdToken("valid-token")).thenReturn(firebaseToken);
        lenient().when(firebaseToken.getUid()).thenReturn(UID);
    }

    @AfterEach
    void tearDown() {
        firebaseAuthStatic.close();
    }

    @Test
    void testEndpoint_returnsSampleLocation_withoutAuth() throws Exception {
        mockMvc.perform(get("/api/locations/test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cityName").value("Stillwater"))
                .andExpect(jsonPath("$.stateName").value("OK"));
    }

    @Test
    void missingAuthHeader_returns401() throws Exception {
        mockMvc.perform(get("/api/locations"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void nonBearerHeader_returns401() throws Exception {
        mockMvc.perform(get("/api/locations").header("Authorization", "Basic abc123"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void emptyBearerToken_returns401() throws Exception {
        mockMvc.perform(get("/api/locations").header("Authorization", "Bearer    "))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidToken_returns401() throws Exception {
        FirebaseAuthException exception = Mockito.mock(FirebaseAuthException.class);
        when(firebaseAuth.verifyIdToken("bad-token")).thenThrow(exception);
        mockMvc.perform(get("/api/locations").header("Authorization", "Bearer bad-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void lowercaseBearer_isAccepted() throws Exception {
        when(firestoreService.getLocations(UID)).thenReturn(List.of());
        mockMvc.perform(get("/api/locations").header("Authorization", "bearer valid-token"))
                .andExpect(status().isOk());
    }

    @Test
    void getLocations_success() throws Exception {
        when(firestoreService.getLocations(UID)).thenReturn(List.of(
                Map.of("id", LOCATION_ID, "cityName", "Stillwater", "stateName", "OK")));
        mockMvc.perform(get("/api/locations").header("Authorization", AUTH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(LOCATION_ID))
                .andExpect(jsonPath("$[0].cityName").value("Stillwater"));
    }

    @Test
    void getLocations_firestoreFailure_returns500() throws Exception {
        when(firestoreService.getLocations(UID)).thenThrow(new RuntimeException("Firestore unavailable"));
        mockMvc.perform(get("/api/locations").header("Authorization", AUTH))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void getLocation_success() throws Exception {
        when(firestoreService.getLocation(UID, LOCATION_ID)).thenReturn(
                Map.of("id", LOCATION_ID, "cityName", "Stillwater", "stateName", "OK"));
        mockMvc.perform(get("/api/locations/{locationId}", LOCATION_ID).header("Authorization", AUTH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(LOCATION_ID))
                .andExpect(jsonPath("$.cityName").value("Stillwater"));
    }

    @Test
    void getLocation_notFound_returns404() throws Exception {
        when(firestoreService.getLocation(UID, LOCATION_ID)).thenThrow(
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Location not found"));
        mockMvc.perform(get("/api/locations/{locationId}", LOCATION_ID).header("Authorization", AUTH))
                .andExpect(status().isNotFound());
    }

    @Test
    void getLocation_firestoreFailure_returns500() throws Exception {
        when(firestoreService.getLocation(UID, LOCATION_ID)).thenThrow(new RuntimeException("Firestore unavailable"));
        mockMvc.perform(get("/api/locations/{locationId}", LOCATION_ID).header("Authorization", AUTH))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void createLocation_success() throws Exception {
        when(firestoreService.createLocation(UID, "test-place-id", "Stillwater", "OK", 36.1156, -97.0584))
                .thenReturn(LOCATION_ID);
        mockMvc.perform(post("/api/locations")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(true))
                .andExpect(jsonPath("$.locationId").value(LOCATION_ID));
        verify(firestoreService).createLocation(UID, "test-place-id", "Stillwater", "OK", 36.1156, -97.0584);
    }

    @Test
    void createLocation_missingLongitude_returns400() throws Exception {
        mockMvc.perform(post("/api/locations")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"placeId\":\"test-place-id\",\"cityName\":\"Stillwater\",\"stateName\":\"OK\",\"latitude\":36.1156}"))
                .andExpect(status().isBadRequest());
        verify(firestoreService, never()).createLocation(anyString(), anyString(), anyString(), anyString(),
                org.mockito.ArgumentMatchers.anyDouble(), org.mockito.ArgumentMatchers.anyDouble());
    }

    @Test
    void createLocation_noBody_returns400() throws Exception {
        mockMvc.perform(post("/api/locations").header("Authorization", AUTH))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createLocation_firestoreFailure_returns500() throws Exception {
        when(firestoreService.createLocation(UID, "test-place-id", "Stillwater", "OK", 36.1156, -97.0584))
                .thenThrow(new RuntimeException("Firestore unavailable"));
        mockMvc.perform(post("/api/locations")
                        .header("Authorization", AUTH)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void deleteLocation_success_returns204() throws Exception {
        mockMvc.perform(delete("/api/locations/{locationId}", LOCATION_ID).header("Authorization", AUTH))
                .andExpect(status().isNoContent());
        verify(firestoreService).deleteLocation(UID, LOCATION_ID);
    }

    @Test
    void deleteLocation_notFound_returns404() throws Exception {
        Mockito.doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Location not found"))
                .when(firestoreService).deleteLocation(UID, LOCATION_ID);
        mockMvc.perform(delete("/api/locations/{locationId}", LOCATION_ID).header("Authorization", AUTH))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteLocation_firestoreFailure_returns500() throws Exception {
        Mockito.doThrow(new RuntimeException("Firestore unavailable"))
                .when(firestoreService).deleteLocation(UID, LOCATION_ID);
        mockMvc.perform(delete("/api/locations/{locationId}", LOCATION_ID).header("Authorization", AUTH))
                .andExpect(status().isInternalServerError());
    }
}
