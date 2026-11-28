package backend.bdd;

import backend.FirestoreService;
import backend.LocationController;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;

import io.cucumber.java.After;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import io.cucumber.java.en.Then;

import org.mockito.MockedStatic;
import org.mockito.Mockito;

import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

public class LocationSteps {

    private static final String UID = "test-user";
    private static final String AUTH = "Bearer valid-token";
    private static final String LOCATION_ID = "test-location";

    private FirestoreService firestoreService;
    private MockedStatic<FirebaseAuth> firebaseAuthStatic;
    private MockMvc mockMvc;

    // simulate locations being stored in our database
    private final List<Map<String, Object>> savedLocations = new ArrayList<>();

    @Given("a user is authenticated")
    public void authenticateUser() throws Exception {

        // mock our external dependencies
        firestoreService = mock(FirestoreService.class);
        FirebaseAuth firebaseAuth = mock(FirebaseAuth.class);
        FirebaseToken firebaseToken = mock(FirebaseToken.class);

        // simulate a valid firebase authentication token without actually startin firebase
        firebaseAuthStatic = Mockito.mockStatic(FirebaseAuth.class);
        firebaseAuthStatic.when(FirebaseAuth::getInstance).thenReturn(firebaseAuth);

        when(firebaseAuth.verifyIdToken("valid-token")).thenReturn(firebaseToken);
        when(firebaseToken.getUid()).thenReturn(UID);

        // use the actual location controller without starting the backend
        mockMvc = MockMvcBuilders.standaloneSetup(
                new LocationController(firestoreService)).build();

        // return the locations that have been saved during the test
        when(firestoreService.getLocations(UID)).thenAnswer(
                invocation -> savedLocations);
    }

    @When("the user saves Stillwater as a location")
    public void saveLocation() throws Exception {

        // simulate the firestore save operation
        when(firestoreService.createLocation(
                UID, "test-place-id", "Stillwater", "OK", 36.1156, -97.0584))
                .thenAnswer(invocation -> {

                    savedLocations.add(Map.of(
                            "id", LOCATION_ID,
                            "cityName", invocation.getArgument(2),
                            "stateName", invocation.getArgument(3),
                            "latitude", invocation.getArgument(4),
                            "longitude", invocation.getArgument(5)
                    ));

                    return LOCATION_ID;
                });

        String body = """
                {
                    "placeId": "test-place-id",
                    "cityName": "Stillwater",
                    "stateName": "OK",
                    "latitude": 36.1156,
                    "longitude": -97.0584
                }
                """;

        // send the request to our actual location controller
        mockMvc.perform(post("/api/locations")
                .header("Authorization", AUTH)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(true))
                .andExpect(jsonPath("$.locationId").value(LOCATION_ID));
    }

    @Then("Stillwater should appear in their saved locations")
    public void verifySavedLocation() throws Exception {

        // retrieve the user's locations and verify Stillwater was saved
        mockMvc.perform(get("/api/locations")
                .header("Authorization", AUTH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(LOCATION_ID))
                .andExpect(jsonPath("$[0].cityName").value("Stillwater"))
                .andExpect(jsonPath("$[0].stateName").value("OK"));

        // verify that the controller actually called the save operation
        verify(firestoreService).createLocation(
                UID, "test-place-id", "Stillwater", "OK", 36.1156, -97.0584);
    }

    @After
    public void cleanUp() {

        // close our static mock after the scenario is complete
        if (firebaseAuthStatic != null) {
            firebaseAuthStatic.close();
        }

        savedLocations.clear();
    }
}