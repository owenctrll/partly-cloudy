package backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.server.ResponseStatusException;

import backend.model.GeminiSummary;
import backend.service.GeminiService.Discussion;
import tools.jackson.databind.ObjectMapper;

/**
 * Checks when the Forecaster's Take spends a Gemini request and what it
 * returns when it can't, with Gemini, NWS and Firestore mocked.
 */
class ForecastersTakeServiceTest {

    /** A clock the test can move forward. */
    private static final class TestClock extends Clock {
        private Instant now = Instant.parse("2026-11-09T18:00:00Z");

        void advanceMillis(long millis) {
            now = now.plusMillis(millis);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            TestClock self = this;
            return new Clock() {
                @Override public ZoneId getZone() { return zone; }
                @Override public Clock withZone(ZoneId z) { return self.withZone(z); }
                @Override public Instant instant() { return self.now; }
            };
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private GeminiService gemini;
    private ForecastService forecast;
    private ForecastersTakeStore store;
    private WeatherCache weatherCache;
    private TestClock clock;
    private ForecastersTakeService service;

    @BeforeEach
    void setUp() {
        gemini = mock(GeminiService.class);
        forecast = mock(ForecastService.class);
        store = mock(ForecastersTakeStore.class);
        // Mockito would answer false; null means Firestore couldn't count, so
        // these tests use the service's own count unless a test says otherwise.
        when(store.takeFromDailyBudget(any(), anyInt())).thenReturn(null);
        weatherCache = new WeatherCache();
        clock = new TestClock();
        service = newService(450);
    }

    private ForecastersTakeService newService(int budget) {
        return new ForecastersTakeService(gemini, forecast, store, weatherCache, budget, clock);
    }

    private static Discussion discussion(String productId) {
        return new Discussion("OUN", "Norman, OK", productId, "2026-11-09T11:10:00+00:00",
                "510 AM CST Mon Nov 9 2026", "discussion text");
    }

    private static GeminiSummary take(String productId) {
        GeminiSummary take = new GeminiSummary();
        take.setHeadline("Take for " + productId);
        take.setConfidence("high");
        take.setConfidenceReason("r");
        take.setKeyPoints(List.of("Monday: warm."));
        take.setWhatCouldChange("");
        take.setOffice("Norman, OK");
        take.setOfficeId("OUN");
        take.setSourceProductId(productId);
        take.setIssuedAt("2026-11-09T11:10:00+00:00");
        return take;
    }

    /** Lets the cached discussion expire so the next request sees NWS's latest. */
    private void nextDiscussionCheck() {
        weatherCache.clear();
    }

    @Test
    void summarizesOncePerDiscussion() {
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.summarize(any(), any())).thenReturn(take("A"));

        GeminiSummary first = service.getForOffice("OUN");
        nextDiscussionCheck();
        GeminiSummary second = service.getForOffice("OUN");

        assertSame(first, second);
        verify(gemini, times(1)).summarize(any(), any());
        verify(store).save(first);
    }

    @Test
    void newDiscussion_getsANewSummary() {
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.summarize(any(), any())).thenReturn(take("A"));
        service.getForOffice("OUN");

        nextDiscussionCheck();
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("B"));
        when(gemini.summarize(any(), any())).thenReturn(take("B"));

        assertEquals("B", service.getForOffice("OUN").getSourceProductId());
        verify(gemini, times(2)).summarize(any(), any());
    }

    @Test
    void storedTakeForTheSameDiscussion_skipsGemini() {
        // e.g. after a Cloud Run restart, or made by another instance.
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(store.load("OUN")).thenReturn(take("A"));

        assertEquals("A", service.getForOffice("OUN").getSourceProductId());
        verify(gemini, never()).summarize(any(), any());
    }

    @Test
    void geminiFails_returnsThePreviousTake() {
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("B"));
        when(store.load("OUN")).thenReturn(take("A"));
        when(gemini.summarize(any(), any())).thenThrow(new IllegalStateException("429"));

        assertEquals("A", service.getForOffice("OUN").getSourceProductId());
    }

    @Test
    void geminiFails_withOnlyATakeOverADayOld_is503() {
        GeminiSummary old = take("OLD");
        old.setIssuedAt("2026-11-08T17:00:00+00:00");
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(store.load("OUN")).thenReturn(old);
        when(gemini.summarize(any(), any())).thenThrow(new IllegalStateException("503"));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.getForOffice("OUN"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatusCode());
    }

    @Test
    void geminiFails_withNothingToFallBackOn_is503() {
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.summarize(any(), any())).thenThrow(new IllegalStateException("429"));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.getForOffice("OUN"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatusCode());
    }

    @Test
    void geminiFails_waitsBeforeTryingThatDiscussionAgain() {
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.summarize(any(), any())).thenThrow(new IllegalStateException("429"));

        assertThrows(ResponseStatusException.class, () -> service.getForOffice("OUN"));
        assertThrows(ResponseStatusException.class, () -> service.getForOffice("OUN"));
        verify(gemini, times(1)).summarize(any(), any());

        clock.advanceMillis(ForecastersTakeService.RETRY_AFTER_FAILURE_MILLIS);
        assertThrows(ResponseStatusException.class, () -> service.getForOffice("OUN"));
        verify(gemini, times(2)).summarize(any(), any());
    }

    @Test
    void geminiBusy_triesAgainSooner() {
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.summarize(any(), any())).thenThrow(HttpServerErrorException.create(
                HttpStatus.SERVICE_UNAVAILABLE, "high demand", HttpHeaders.EMPTY, null, null));

        assertThrows(ResponseStatusException.class, () -> service.getForOffice("OUN"));
        clock.advanceMillis(ForecastersTakeService.RETRY_AFTER_BUSY_MILLIS - 1);
        assertThrows(ResponseStatusException.class, () -> service.getForOffice("OUN"));
        verify(gemini, times(1)).summarize(any(), any());

        clock.advanceMillis(1);
        assertThrows(ResponseStatusException.class, () -> service.getForOffice("OUN"));
        verify(gemini, times(2)).summarize(any(), any());
    }

    @Test
    void nwsFails_returnsThePreviousTake() {
        when(gemini.latestDiscussion("OUN")).thenThrow(new IllegalStateException("NWS down"));
        when(store.load("OUN")).thenReturn(take("A"));

        assertEquals("A", service.getForOffice("OUN").getSourceProductId());
    }

    @Test
    void dailyBudget_stopsGeminiUntilTheNextPacificDay() {
        service = newService(1);
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.latestDiscussion("LUB")).thenReturn(new Discussion(
                "LUB", "Lubbock, TX", "L", "t", null, "text"));
        when(gemini.summarize(any(), any())).thenReturn(take("A"));

        service.getForOffice("OUN");
        assertThrows(ResponseStatusException.class, () -> service.getForOffice("LUB"));
        verify(gemini, times(1)).summarize(any(), any());

        // 18:00 UTC is 10 AM Pacific; 14 hours later it's the next Pacific day.
        clock.advanceMillis(14 * 60 * 60 * 1000L);
        nextDiscussionCheck();
        service.getForOffice("LUB");
        verify(gemini, times(2)).summarize(any(), any());
    }

    @Test
    void dailyBudget_usesTheSharedCountInFirestore() {
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.summarize(any(), any())).thenReturn(take("A"));
        // Other instances have used up today's requests.
        when(store.takeFromDailyBudget("2026-11-09", 450)).thenReturn(false);

        assertThrows(ResponseStatusException.class, () -> service.getForOffice("OUN"));
        verify(gemini, never()).summarize(any(), any());
    }

    @Test
    void dailyBudget_firestoreAllows_evenPastThisInstancesOwnCount() {
        service = newService(1);
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.latestDiscussion("LUB")).thenReturn(new Discussion(
                "LUB", "Lubbock, TX", "L", "t", null, "text"));
        when(gemini.summarize(any(), any())).thenReturn(take("A"));
        when(store.takeFromDailyBudget("2026-11-09", 1)).thenReturn(true);

        service.getForOffice("OUN");
        service.getForOffice("LUB");
        verify(gemini, times(2)).summarize(any(), any());
    }

    @Test
    void dailyBudget_countsTheRewriteRequest() {
        service = newService(2);
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.latestDiscussion("LUB")).thenReturn(new Discussion(
                "LUB", "Lubbock, TX", "L", "t", null, "text"));
        // Gemini's first answer needs a rewrite, so OUN asks for a second request.
        when(gemini.summarize(any(), any())).thenAnswer(invocation -> {
            BooleanSupplier mayAskAgain = invocation.getArgument(1);
            mayAskAgain.getAsBoolean();
            return take("A");
        });

        service.getForOffice("OUN");
        // Both requests are used up, so LUB isn't summarized.
        assertThrows(ResponseStatusException.class, () -> service.getForOffice("LUB"));
        verify(gemini, times(1)).summarize(any(), any());
    }

    @Test
    void simultaneousRequests_makeOneGeminiCall() throws Exception {
        CountDownLatch inGemini = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        when(gemini.latestDiscussion("OUN")).thenReturn(discussion("A"));
        when(gemini.summarize(any(), any())).thenAnswer(invocation -> {
            inGemini.countDown();
            release.await(5, TimeUnit.SECONDS);
            return take("A");
        });

        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            Future<GeminiSummary> first = pool.submit(() -> service.getForOffice("OUN"));
            inGemini.await(5, TimeUnit.SECONDS);
            List<Future<GeminiSummary>> others = List.of(
                    pool.submit(() -> service.getForOffice("OUN")),
                    pool.submit(() -> service.getForOffice("OUN")));
            release.countDown();

            assertEquals("A", first.get(5, TimeUnit.SECONDS).getSourceProductId());
            for (Future<GeminiSummary> f : others) {
                assertEquals("A", f.get(5, TimeUnit.SECONDS).getSourceProductId());
            }
        } finally {
            pool.shutdownNow();
        }
        verify(gemini, times(1)).summarize(any(), any());
    }

    @Test
    void officeFor_readsCwaOrTheOfficeUrl() {
        ObjectMapper mapper = new ObjectMapper();
        assertEquals("OUN", ForecastersTakeService.officeFor(mapper.readTree(
                "{\"properties\":{\"cwa\":\"OUN\"}}")));
        assertEquals("LUB", ForecastersTakeService.officeFor(mapper.readTree(
                "{\"properties\":{\"forecastOffice\":\"https://api.weather.gov/offices/LUB\"}}")));
        assertThrows(IllegalStateException.class, () -> ForecastersTakeService.officeFor(
                mapper.readTree("{\"properties\":{}}")));
    }

    @Test
    void placeNwsDoesNotCover_is503() {
        when(forecast.getPoints(51.5, -0.1)).thenThrow(new RuntimeException("NWS 404"));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.getForLocation(51.5, -0.1));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatusCode());
    }
}
