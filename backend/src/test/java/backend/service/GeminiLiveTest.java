package backend.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import backend.model.GeminiSummary;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.SerializationFeature;

/**
 * Calls the real Gemini API and prints the Forecaster's Take, for trying out
 * prompt changes. Skipped unless GEMINI_LIVE_OFFICES is set, because every
 * office costs a Gemini request (two if it needs a jargon rewrite) from the
 * daily limit.
 *
 * Latest discussions from NWS:
 *   GEMINI_API_KEY=... GEMINI_LIVE_OFFICES=OUN,LUB ./mvnw test -Dtest=GeminiLiveTest
 *
 * The saved discussions in src/test/resources/afd, each checked for what it
 * must say (see MUST_SAY). Use these after any prompt change:
 *   GEMINI_API_KEY=... GEMINI_LIVE_OFFICES=saved ./mvnw test -Dtest=GeminiLiveTest
 * or name some of them, to retry only those: GEMINI_LIVE_OFFICES=saved:ind,oun
 */
@EnabledIfEnvironmentVariable(named = "GEMINI_LIVE_OFFICES", matches = ".+")
class GeminiLiveTest {

    // What each saved discussion's take must mention, as patterns over the key
    // points (or over every field, for "any:"). These are the hazards and
    // places the forecasters stressed, chosen after the first prompt missed them.
    private static final Map<String, List<String>> MUST_SAY = new LinkedHashMap<>();
    static {
        MUST_SAY.put("oun", List.of("cool"));
        MUST_SAY.put("lub", List.of());
        MUST_SAY.put("ewx", List.of("flood", "edwards plateau|rio grande"));
        MUST_SAY.put("tbw", List.of("cold front|cooler"));
        MUST_SAY.put("psr", List.of("salt|gila"));
        MUST_SAY.put("afc", List.of("blizzard", "any:thompson pass"));
        MUST_SAY.put("ajk", List.of("wind", "snow"));
        MUST_SAY.put("rah", List.of("freez", "frost"));
        // Severe storms with damaging wind, plus a low tornado risk in the details.
        MUST_SAY.put("ind", List.of("severe|thunderstorm", "wind"));
    }

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void printForecastersTake() throws IOException {
        String model = System.getenv().getOrDefault("GEMINI_MODEL", "gemini-3.5-flash-lite");
        GeminiService service = new GeminiService(mapper, System.getenv("GEMINI_API_KEY"), model);
        String offices = System.getenv("GEMINI_LIVE_OFFICES").strip();

        if (offices.toLowerCase().startsWith("saved")) {
            List<String> only = offices.contains(":")
                    ? List.of(offices.substring(offices.indexOf(':') + 1).toLowerCase().split("\\s*,\\s*"))
                    : List.copyOf(MUST_SAY.keySet());
            int failed = 0;
            for (String name : only) {
                if (!MUST_SAY.containsKey(name)) {
                    System.out.println("==== no saved discussion named " + name);
                    failed++;
                    continue;
                }
                System.out.println("==== saved " + name);
                try {
                    GeminiSummary take = service.summarize(GeminiService.discussionFrom(
                            name.toUpperCase(), "saved-" + name, "", fixture(name)));
                    print(take);
                    List<String> missing = missing(take, MUST_SAY.get(name));
                    System.out.println(missing.isEmpty() ? "PASS" : "MISSING: " + missing);
                    if (!missing.isEmpty()) {
                        failed++;
                    }
                } catch (RuntimeException e) {
                    System.out.println("FAILED: " + e.getMessage());
                    failed++;
                }
            }
            System.out.println("==== " + failed + " of " + only.size() + " saved discussions failed");
            return;
        }

        for (String office : offices.split(",")) {
            System.out.println("==== " + office.strip());
            try {
                print(service.getOfficeSummary(office.strip()));
            } catch (RuntimeException e) {
                System.out.println("FAILED: " + e.getMessage());
            }
        }
    }

    private void print(GeminiSummary take) {
        System.out.println(mapper.writer(SerializationFeature.INDENT_OUTPUT).writeValueAsString(take));
    }

    private static List<String> missing(GeminiSummary take, List<String> mustSay) {
        String points = String.join("\n", take.getKeyPoints());
        String everything = String.join("\n", points, take.getHeadline(),
                take.getConfidenceReason(), take.getWhatCouldChange());
        List<String> missing = new ArrayList<>();
        for (String rule : mustSay) {
            boolean anyField = rule.startsWith("any:");
            String pattern = anyField ? rule.substring(4) : rule;
            if (!Pattern.compile(pattern, Pattern.CASE_INSENSITIVE)
                    .matcher(anyField ? everything : points).find()) {
                missing.add(rule);
            }
        }
        return missing;
    }

    private static String fixture(String name) throws IOException {
        try (InputStream in = GeminiLiveTest.class.getResourceAsStream("/afd/" + name + ".txt")) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
