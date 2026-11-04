package backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class WeatherCacheTest {

    private WeatherCache cache;
    private AtomicInteger calls; // counts how often the "NWS call" really runs

    @BeforeEach
    void setUp() {
        cache = new WeatherCache();
        calls = new AtomicInteger();
    }

    @Test
    void secondCallWithinTtl_usesCachedValue() {
        String first = cache.get("k", 60_000, () -> "value" + calls.incrementAndGet());
        String second = cache.get("k", 60_000, () -> "value" + calls.incrementAndGet());

        assertEquals("value1", first);
        assertEquals("value1", second);   // same cached value, loader not run again
        assertEquals(1, calls.get());
    }

    @Test
    void expiredEntry_isLoadedAgain() throws Exception {
        cache.get("k", 1, () -> "value" + calls.incrementAndGet());
        Thread.sleep(25); // longer than the 1 ms TTL
        String second = cache.get("k", 1, () -> "value" + calls.incrementAndGet());

        assertEquals("value2", second);
        assertEquals(2, calls.get());
    }

    @Test
    void differentKeys_areCachedSeparately() {
        cache.get("a", 60_000, () -> "value" + calls.incrementAndGet());
        cache.get("b", 60_000, () -> "value" + calls.incrementAndGet());

        assertEquals(2, calls.get());
    }

    @Test
    void loaderException_isNotCached() {
        assertThrows(RuntimeException.class, () ->
                cache.get("k", 60_000, () -> {
                    calls.incrementAndGet();
                    throw new RuntimeException("NWS down");
                }));

        // Next request must try NWS again and can succeed.
        String result = cache.get("k", 60_000, () -> "value" + calls.incrementAndGet());

        assertEquals("value2", result);
        assertEquals(2, calls.get());
    }

    @Test
    void nullResult_isNotCached() {
        String first = cache.get("k", 60_000, () -> { calls.incrementAndGet(); return null; });
        String second = cache.get("k", 60_000, () -> { calls.incrementAndGet(); return null; });

        assertNull(first);
        assertNull(second);
        assertEquals(2, calls.get());
    }

    @Test
    void key_roundsCoordinatesToFourDecimals() {
        assertEquals(
                WeatherCache.key("alerts", 36.11561, -97.05841),
                WeatherCache.key("alerts", 36.11559, -97.05839));
        assertNotEquals(
                WeatherCache.key("alerts", 36.1156, -97.0584),
                WeatherCache.key("history", 36.1156, -97.0584));
    }

    @Test
    void cacheStaysUnderMaximumSize() {
        for (int i = 0; i < 1100; i++) {
            int n = i;
            cache.get("key" + n, 60_000, () -> "value" + n);
        }

        assertTrue(cache.size() <= 1000, "size was " + cache.size());
    }
}
