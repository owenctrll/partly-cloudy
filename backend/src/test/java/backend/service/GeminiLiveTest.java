package backend.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import backend.model.GeminiSummary;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.SerializationFeature;

/**
 * Calls the real NWS and Gemini APIs and prints the Forecaster's Take, for
 * trying out prompt changes. Skipped unless GEMINI_LIVE_OFFICES is set,
 * because every office costs one Gemini request from the daily limit.
 *
 *   GEMINI_API_KEY=... GEMINI_LIVE_OFFICES=OUN,LUB ./mvnw test -Dtest=GeminiLiveTest
 */
@EnabledIfEnvironmentVariable(named = "GEMINI_LIVE_OFFICES", matches = ".+")
class GeminiLiveTest {

    @Test
    void printForecastersTake() {
        String model = System.getenv().getOrDefault("GEMINI_MODEL", "gemini-3.5-flash-lite");
        ObjectMapper mapper = new ObjectMapper();
        GeminiService service = new GeminiService(
                mapper, null, System.getenv("GEMINI_API_KEY"), model);

        for (String office : System.getenv("GEMINI_LIVE_OFFICES").split(",")) {
            System.out.println("==== " + office.strip());
            try {
                GeminiSummary take = service.getOfficeSummary(office.strip());
                System.out.println(mapper.writer(SerializationFeature.INDENT_OUTPUT)
                        .writeValueAsString(take));
            } catch (RuntimeException e) {
                System.out.println("FAILED: " + e.getMessage());
            }
        }
    }
}
