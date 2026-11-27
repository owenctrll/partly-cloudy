package backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.Test;

import backend.model.GeminiSummary;
import tools.jackson.databind.ObjectMapper;

/**
 * Checks the Forecaster's Take pieces that don't need Gemini: cleaning the
 * NWS discussion, reading Gemini's JSON, and catching made-up numbers. The
 * fixtures are real discussions from Norman (OUN) and Lubbock (LUB).
 */
class GeminiServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    private static String fixture(String name) throws IOException {
        try (InputStream in = GeminiServiceTest.class.getResourceAsStream("/afd/" + name)) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    @Test
    void cleanDiscussion_keepsTheForecastersDiscussion() throws IOException {
        String cleaned = GeminiService.cleanDiscussion(fixture("oun.txt"));

        assertTrue(cleaned.startsWith("...New AVIATION..."));
        assertTrue(cleaned.contains(".KEY MESSAGES..."));
        assertTrue(cleaned.contains("Cooler weather arrives Thursday and Friday."));
        assertTrue(cleaned.contains(".LONG TERM..."));
        assertTrue(cleaned.contains("are only ~20 to 30% at this time."));
        assertTrue(cleaned.contains("OK...None."));
    }

    @Test
    void cleanDiscussion_dropsWhatGeminiDoesNotNeed() throws IOException {
        String cleaned = GeminiService.cleanDiscussion(fixture("oun.txt"));

        assertFalse(cleaned.contains("FXUS64"), "product header");
        assertFalse(cleaned.contains("Area Forecast Discussion"), "product header");
        assertFalse(cleaned.contains(".AVIATION..."), "aviation section");
        assertFalse(cleaned.contains("TAFS"), "aviation section");
        assertFalse(cleaned.contains("Oklahoma City OK  72"), "point temps table");
        assertFalse(cleaned.contains("Issued at"), "issue-time lines");
        assertFalse(cleaned.contains("Mahale"), "forecaster signature");
        assertFalse(cleaned.contains("&&"));
        assertFalse(cleaned.contains("$$"));
        assertFalse(cleaned.contains("NEAR TERM...10"), "staffing lines after $$");
    }

    @Test
    void cleanDiscussion_handlesWindowsLineEndings() throws IOException {
        String crlf = fixture("lub.txt").replace("\n", "\r\n");

        assertEquals(GeminiService.cleanDiscussion(fixture("lub.txt")),
                GeminiService.cleanDiscussion(crlf));
    }

    @Test
    void cleanDiscussion_isMuchShorterThanTheProduct() throws IOException {
        String product = fixture("oun.txt");
        assertTrue(GeminiService.cleanDiscussion(product).length() < product.length() * 0.8);
    }

    @Test
    void officeName_readsTheOfficeLine() throws IOException {
        assertEquals("Norman, OK", GeminiService.officeName(fixture("oun.txt"), "OUN"));
        assertEquals("Lubbock, TX", GeminiService.officeName(fixture("lub.txt"), "LUB"));
        assertEquals("OUN", GeminiService.officeName("no office line here", "OUN"));
    }

    @Test
    void alertSentences_findsWarningsWithTheirPlaces() throws IOException {
        List<String> afc = GeminiService.alertSentences(GeminiService.cleanDiscussion(fixture("afc.txt")));
        assertTrue(afc.contains("Blizzard Warning has been issued for Thompson Pass Monday into Tuesday."),
                afc.toString());

        List<String> ajk = GeminiService.alertSentences(GeminiService.cleanDiscussion(fixture("ajk.txt")));
        assertTrue(ajk.stream().anyMatch(s -> s.startsWith("High Wind Warning for Prince of Wales Island")),
                ajk.toString());
        assertTrue(ajk.stream().noneMatch(s -> s.contains("AKZ") || s.contains("PKZ")), ajk.toString());
    }

    @Test
    void alertSentences_isEmptyOnAQuietDay() throws IOException {
        assertEquals(List.of(), GeminiService.alertSentences(GeminiService.cleanDiscussion(fixture("oun.txt"))));
    }

    @Test
    void issuedLine_readsTheHeaderTime() throws IOException {
        assertEquals("510 AM CST Mon Nov 9 2026", GeminiService.issuedLine(fixture("oun.txt")));
        assertEquals(null, GeminiService.issuedLine("no header"));
    }

    @Test
    void toSummary_readsGeminisJson() {
        GeminiSummary summary = GeminiService.toSummary(objectMapper.readTree("""
                {"keyPoints": [" Today: warm, highs in the low to mid 70s. ", "",
                               "Thursday and Friday: cooler, mid 50s to mid 60s."],
                 "whatCouldChange": "Rain chances Sunday depend on a storm's track.",
                 "confidenceReason": "The cooldown is well agreed on.",
                 "confidence": "High",
                 "headline": "Warm through Wednesday, then a short cooldown."}
                """));

        assertEquals("Warm through Wednesday, then a short cooldown", summary.getHeadline());
        assertEquals("high", summary.getConfidence());
        assertEquals(List.of("Today: warm, highs in the low to mid 70s.",
                "Thursday and Friday: cooler, mid 50s to mid 60s."), summary.getKeyPoints());
    }

    @Test
    void toSummary_keepsAtMostFourKeyPoints() {
        GeminiSummary summary = GeminiService.toSummary(objectMapper.readTree("""
                {"keyPoints": ["a", "b", "c", "d", "e"], "whatCouldChange": "",
                 "confidenceReason": "r", "confidence": "low", "headline": "h"}
                """));

        assertEquals(4, summary.getKeyPoints().size());
        assertEquals("", summary.getWhatCouldChange());
    }

    @Test
    void toSummary_rejectsUnusableAnswers() {
        assertThrows(IllegalStateException.class, () -> GeminiService.toSummary(objectMapper.readTree("""
                {"keyPoints": ["a"], "whatCouldChange": "", "confidenceReason": "r",
                 "confidence": "very sure", "headline": "h"}
                """)));
        assertThrows(IllegalStateException.class, () -> GeminiService.toSummary(objectMapper.readTree("""
                {"keyPoints": [], "whatCouldChange": "", "confidenceReason": "r",
                 "confidence": "high", "headline": "h"}
                """)));
        assertThrows(IllegalStateException.class, () -> GeminiService.toSummary(objectMapper.readTree("""
                {"keyPoints": ["a"], "whatCouldChange": "", "confidenceReason": "r",
                 "confidence": "high", "headline": "  "}
                """)));
    }

    private static GeminiSummary summaryWith(String headline, String... keyPoints) {
        GeminiSummary summary = new GeminiSummary();
        summary.setHeadline(headline);
        summary.setKeyPoints(List.of(keyPoints));
        summary.setConfidenceReason("Computer models agree.");
        summary.setWhatCouldChange("");
        return summary;
    }

    @Test
    void bannedWords_catchesJargonAndDayWords() {
        GeminiSummary summary = summaryWith(
                "Fog and drizzle possible tonight followed by a cooldown",
                "Sunday: An approaching wave brings Precipitation.",
                "Monday: A trough moves in.");
        summary.setWhatCouldChange("The upper-level low could slow down.");

        assertEquals(List.of("wave", "precipitation", "trough", "tonight", "upper-level"),
                GeminiService.bannedWords(summary));

        summary = summaryWith("Rain late in the period",
                "Friday: A closed low and low pressure system bring rain.");
        summary.setConfidenceReason("Medium range guidance agrees.");
        assertEquals(List.of("closed low", "low pressure", "the period", "medium range", "guidance"),
                GeminiService.bannedWords(summary));
    }

    @Test
    void bannedWords_allowsPlainWordsAndPlaceNames() {
        GeminiSummary summary = summaryWith(
                "A heat wave builds Tuesday, then storms Thursday",
                "Monday night: Fog near Oak Ridge and Cape Girardeau.",
                "Wednesday: A cold front brings cooler air and rain.");

        assertEquals(List.of(), GeminiService.bannedWords(summary));
    }

    @Test
    void bannedWords_catchesZoneCodes() {
        // Gemini's headline for Norman on Nov 27, 2026.
        GeminiSummary summary = summaryWith(
                "High Wind Watch from Saturday evening through late Saturday night for "
                        + "OKZ004-005-009-010-014>016-021>023-033>038",
                "Sunday: A Wind Advisory covers TXZ083>090 until 8 AM.");

        assertEquals(List.of("txz083", "okz004"), GeminiService.bannedWords(summary));
    }

    @Test
    void cleanDiscussion_dropsAlertSectionsThatListZones() throws IOException {
        String withAlerts = fixture("oun.txt").replace("OK...None.\nTX...None.",
                "OK...High Wind Watch from Saturday evening through late Saturday\n"
                        + "     night for OKZ004-005-009-010-014>016-021>023-033>038.\n\n"
                        + "TX...Wind Advisory from 9 PM Saturday to 8 AM CST Sunday for\n"
                        + "     TXZ083>090.");
        String cleaned = GeminiService.cleanDiscussion(withAlerts);

        assertFalse(cleaned.contains("WATCHES/WARNINGS/ADVISORIES"), cleaned);
        assertFalse(cleaned.contains("OKZ004"));
        assertFalse(cleaned.contains("TXZ083"));
        assertTrue(cleaned.contains(".LONG TERM..."), "the rest of the discussion stays");
    }

    @Test
    void longKeyPoints_flagsOnlyPointsOverTheLimit() {
        String longPoint = "Monday: " + "word ".repeat(GeminiService.MAX_KEY_POINT_WORDS).trim();
        GeminiSummary summary = summaryWith("Rain Monday", "Sunday: Dry and mild.", longPoint);

        assertEquals(List.of(longPoint), GeminiService.longKeyPoints(summary));
        assertEquals(List.of(), GeminiService.longKeyPoints(
                summaryWith("Rain Monday", "Sunday: Dry and mild.")));
    }

    @Test
    void rewriteFeedback_namesWhatToFix() {
        String feedback = GeminiService.rewriteFeedback(List.of("tonight"), List.of("Monday: long"));
        assertTrue(feedback.contains("tonight"));
        assertTrue(feedback.contains("\"Monday: long\""));

        feedback = GeminiService.rewriteFeedback(List.of(), List.of("Monday: long"));
        assertFalse(feedback.contains("won't understand"));
    }

    @Test
    void unsupportedNumbers_catchesNumbersNotInTheDiscussion() throws IOException {
        String discussion = GeminiService.cleanDiscussion(fixture("oun.txt"));
        GeminiSummary summary = new GeminiSummary();
        summary.setHeadline("Highs in the mid 70s, then a cooldown");
        summary.setKeyPoints(List.of(
                "Thursday: cooler, mid 50s to mid 60s.",
                "Sunday: a 20 to 30% chance of rain."));
        summary.setConfidenceReason("Models agree.");
        summary.setWhatCouldChange("");

        assertEquals(List.of(), GeminiService.unsupportedNumbers(summary, discussion));

        summary.setKeyPoints(List.of("Sunday: a 45% chance of rain, up to 2 inches."));
        assertEquals(List.of("45", "2"), GeminiService.unsupportedNumbers(summary, discussion));
    }

    @Test
    void unsupportedNumbers_ignoresNumbersOnlyInDroppedSections() throws IOException {
        // "12" only appears in the aviation section ("12Z TAFS"), which Gemini never sees.
        String discussion = GeminiService.cleanDiscussion(fixture("oun.txt"));
        GeminiSummary summary = new GeminiSummary();
        summary.setHeadline("h");
        summary.setKeyPoints(List.of("Fog until 12."));
        summary.setConfidenceReason("r");
        summary.setWhatCouldChange("");

        assertEquals(List.of("12"), GeminiService.unsupportedNumbers(summary, discussion));
    }
}
