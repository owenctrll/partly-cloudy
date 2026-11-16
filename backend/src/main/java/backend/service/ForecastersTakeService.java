package backend.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.server.ResponseStatusException;

import backend.model.GeminiSummary;
import backend.service.GeminiService.Discussion;
import tools.jackson.databind.JsonNode;

/**
 * Serves the Forecaster's Take while spending as few Gemini requests as
 * possible. The free Gemini plan allows about 500 requests a day, and NWS
 * offices issue about 4 discussions a day each, so a summary is made once
 * per discussion and shared by everyone under that office.
 *
 * For each request:
 *  1. Look up the office's latest discussion (cached for a few minutes).
 *  2. If a take for that exact discussion is in memory or in Firestore,
 *     return it.
 *  3. Otherwise ask Gemini, one request at a time per office, within a
 *     daily budget, and store the result.
 *  4. If that fails, return the office's previous take, which shows its own
 *     issue time, as long as it's under a day old. With nothing recent to
 *     fall back on, answer 503 so the app hides the card.
 */
@Service
public class ForecastersTakeService {

    private static final Logger log = LoggerFactory.getLogger(ForecastersTakeService.class);

    // A new discussion shows up within this long of NWS issuing it.
    static final long DISCUSSION_TTL_MILLIS = 10 * 60 * 1000;
    // After Gemini fails for a discussion, wait this long before trying it again,
    // so a rate limit or outage isn't hit again by every request.
    static final long RETRY_AFTER_FAILURE_MILLIS = 15 * 60 * 1000;
    // Gemini's 503 "high demand" is Google's servers being busy for everyone,
    // not our limits, and it usually clears within minutes.
    static final long RETRY_AFTER_BUSY_MILLIS = 2 * 60 * 1000;
    // An older take talks about days that have already gone by, so it's
    // worse than no card. Offices issue a new discussion about every 6 hours.
    static final long MAX_FALLBACK_AGE_MILLIS = 24 * 60 * 60 * 1000;
    // Gemini's daily limits reset at midnight Pacific time.
    private static final ZoneId QUOTA_ZONE = ZoneId.of("America/Los_Angeles");

    private final GeminiService geminiService;
    private final ForecastService forecastService;
    private final ForecastersTakeStore store;
    private final WeatherCache weatherCache;
    private final int dailyBudget;
    private final Clock clock;

    // Latest take per office, so most requests don't need Firestore either.
    private final ConcurrentHashMap<String, GeminiSummary> latest = new ConcurrentHashMap<>();
    // One lock per office, so a burst of requests makes one Gemini call, not many.
    private final ConcurrentHashMap<String, Object> officeLocks = new ConcurrentHashMap<>();
    // Discussion product ID -> time (ms) when Gemini may be tried for it again.
    private final ConcurrentHashMap<String, Long> failedUntil = new ConcurrentHashMap<>();

    private LocalDate budgetDay;
    private int usedToday;

    @Autowired
    public ForecastersTakeService(
            GeminiService geminiService,
            ForecastService forecastService,
            ForecastersTakeStore store,
            WeatherCache weatherCache,
            // Stay a little under Gemini's 500/day so other uses of the key,
            // like local testing, have room.
            @Value("${gemini.daily-budget:450}") int dailyBudget) {
        this(geminiService, forecastService, store, weatherCache, dailyBudget, Clock.systemUTC());
    }

    ForecastersTakeService(GeminiService geminiService, ForecastService forecastService,
            ForecastersTakeStore store, WeatherCache weatherCache, int dailyBudget, Clock clock) {
        this.geminiService = geminiService;
        this.forecastService = forecastService;
        this.store = store;
        this.weatherCache = weatherCache;
        this.dailyBudget = dailyBudget;
        this.clock = clock;
    }

    /** The take for the NWS office that covers these coordinates. */
    public GeminiSummary getForLocation(double lat, double lon) {
        String office;
        try {
            office = officeFor(forecastService.getPoints(lat, lon));
        } catch (RuntimeException e) {
            // Includes places NWS doesn't cover, like outside the US.
            log.warn("No NWS forecast office for {},{}", lat, lon, e);
            throw unavailable(e);
        }
        return getForOffice(office);
    }

    /** The take for one NWS office, e.g. "OUN". */
    public GeminiSummary getForOffice(String office) {
        Discussion discussion;
        try {
            discussion = weatherCache.get("afd:" + office, DISCUSSION_TTL_MILLIS,
                    () -> geminiService.latestDiscussion(office));
        } catch (RuntimeException e) {
            log.warn("Could not load the forecast discussion for {}", office, e);
            return previousOrUnavailable(office, e);
        }

        GeminiSummary cached = latest.get(office);
        if (isFor(cached, discussion)) {
            return cached;
        }

        synchronized (officeLocks.computeIfAbsent(office, k -> new Object())) {
            // Another request may have made it while this one waited.
            cached = latest.get(office);
            if (isFor(cached, discussion)) {
                return cached;
            }

            GeminiSummary stored = store.load(office);
            if (stored != null) {
                latest.put(office, stored);
                if (isFor(stored, discussion)) {
                    return stored;
                }
            }

            Long retryAt = failedUntil.get(discussion.productId());
            if (retryAt != null && clock.millis() < retryAt) {
                return previousOrUnavailable(office, null);
            }
            if (!takeFromBudget()) {
                log.warn("Daily Gemini budget of {} used up; not summarizing {}", dailyBudget,
                        discussion.productId());
                return previousOrUnavailable(office, null);
            }

            try {
                // A rewrite request comes out of the same budget.
                GeminiSummary fresh = geminiService.summarize(discussion, this::takeFromBudget);
                latest.put(office, fresh);
                failedUntil.remove(discussion.productId());
                store.save(fresh);
                return fresh;
            } catch (RuntimeException e) {
                log.warn("Gemini could not summarize {} for {}", discussion.productId(), office, e);
                long wait = e instanceof HttpServerErrorException.ServiceUnavailable
                        ? RETRY_AFTER_BUSY_MILLIS : RETRY_AFTER_FAILURE_MILLIS;
                failedUntil.put(discussion.productId(), clock.millis() + wait);
                return previousOrUnavailable(office, e);
            }
        }
    }

    static String officeFor(JsonNode points) {
        JsonNode properties = points == null ? null : points.get("properties");
        String office = text(properties, "cwa");
        if (office == null) {
            String url = text(properties, "forecastOffice");
            if (url != null) {
                office = url.substring(url.lastIndexOf('/') + 1);
            }
        }
        if (office == null || office.isBlank()) {
            throw new IllegalStateException("NWS did not return a forecast office.");
        }
        return office;
    }

    private static String text(JsonNode node, String field) {
        if (node == null || node.get(field) == null || node.get(field).isNull()) {
            return null;
        }
        return node.get(field).asString();
    }

    private static boolean isFor(GeminiSummary take, Discussion discussion) {
        return take != null && discussion.productId().equals(take.getSourceProductId());
    }

    private GeminiSummary previousOrUnavailable(String office, Throwable cause) {
        GeminiSummary previous = latest.get(office);
        if (previous == null) {
            previous = store.load(office);
            if (previous != null) {
                latest.put(office, previous);
            }
        }
        if (previous != null && isRecent(previous)) {
            return previous;
        }
        throw unavailable(cause);
    }

    private boolean isRecent(GeminiSummary take) {
        try {
            long issued = OffsetDateTime.parse(take.getIssuedAt()).toInstant().toEpochMilli();
            return clock.millis() - issued <= MAX_FALLBACK_AGE_MILLIS;
        } catch (RuntimeException e) {
            // No readable issue time means its age is unknown, so don't show it.
            return false;
        }
    }

    private static ResponseStatusException unavailable(Throwable cause) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "The Forecaster's Take is unavailable right now.", cause);
    }

    // Counted in Firestore, shared by every instance and kept across restarts.
    // If Firestore fails, this instance's own count is used instead.
    private synchronized boolean takeFromBudget() {
        LocalDate today = LocalDate.now(clock.withZone(QUOTA_ZONE));
        Boolean counted = store.takeFromDailyBudget(today.toString(), dailyBudget);
        if (counted != null) {
            return counted;
        }
        if (!today.equals(budgetDay)) {
            budgetDay = today;
            usedToday = 0;
        }
        if (usedToday >= dailyBudget) {
            return false;
        }
        usedToday++;
        return true;
    }
}
