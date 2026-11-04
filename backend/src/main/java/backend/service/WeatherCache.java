package backend.service;

import java.util.Comparator;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

import org.springframework.stereotype.Component;

/**
 * Shared in-memory cache for NWS responses.
 *
 * Same idea as the cache in WeatherService (ConcurrentHashMap, timestamps,
 * a maximum size), but as a Spring bean so NwsService and ForecastService
 * can both use it. Each caller passes its own time-to-live.
 */
@Component
public class WeatherCache {

    // Upper limit on stored entries to prevent memory issues.
    private static final int MAX_ENTRIES = 1000;

    // A cached value and the time (ms since epoch) when it stops being valid.
    private record Entry(Object value, long expiresAt) {}

    private final ConcurrentHashMap<String, Entry> entries = new ConcurrentHashMap<>();

    // Builds a cache key from a data type and coordinates, rounded to 4 decimals
    // (the precision NWS accepts), e.g. "alerts:36.1156,-97.0584".
    public static String key(String type, double latitude, double longitude) {
        return String.format(Locale.US, "%s:%.4f,%.4f", type, latitude, longitude);
    }

    /**
     * Returns the cached value for the key if it is still fresh.
     * Otherwise runs the loader (the real NWS call), caches the result for
     * ttlMillis, and returns it. If the loader throws, nothing is cached
     * and the exception passes through to the caller.
     */
    @SuppressWarnings("unchecked")
    public <T> T get(String key, long ttlMillis, Supplier<T> loader) {
        long now = System.currentTimeMillis();

        Entry cached = entries.get(key);
        if (cached != null && now < cached.expiresAt()) {
            return (T) cached.value();
        }

        T value = loader.get();
        if (value != null) {
            entries.put(key, new Entry(value, now + ttlMillis));
            trim(now);
        }
        return value;
    }

    // Removes everything (useful for tests).
    public void clear() {
        entries.clear();
    }

    public int size() {
        return entries.size();
    }

    // When over the limit, drop expired entries first, then the entries
    // closest to expiring until the cache is back under the limit.
    private void trim(long now) {
        if (entries.size() <= MAX_ENTRIES) {
            return;
        }

        entries.entrySet().removeIf(e -> e.getValue().expiresAt() <= now);

        while (entries.size() > MAX_ENTRIES) {
            entries.entrySet().stream()
                    .min(Comparator.comparingLong(
                            (Map.Entry<String, Entry> e) -> e.getValue().expiresAt()))
                    .ifPresent(e -> entries.remove(e.getKey()));
        }
    }
}
