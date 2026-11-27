package backend.service;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

class AlertProcessingFavoritesTest {

    @Test
    void favoritesOnlyOff_allowsEveryLocation() {
        Map<String, Object> settings = Map.of("favoritesOnly", false, "favorites", List.of("a"));

        assertTrue(AlertProcessingService.favoritesAllow(settings, "a"));
        assertTrue(AlertProcessingService.favoritesAllow(settings, "b"));
    }

    @Test
    void favoritesOnlyMissing_countsAsOff() {
        assertTrue(AlertProcessingService.favoritesAllow(Map.of(), "b"));
    }

    @Test
    void favoritesOnlyOn_allowsOnlyFavorites() {
        Map<String, Object> settings = Map.of("favoritesOnly", true, "favorites", List.of("a"));

        assertTrue(AlertProcessingService.favoritesAllow(settings, "a"));
        assertFalse(AlertProcessingService.favoritesAllow(settings, "b"));
    }

    @Test
    void favoritesOnlyOn_withNoFavorites_allowsNothing() {
        assertFalse(AlertProcessingService.favoritesAllow(Map.of("favoritesOnly", true), "a"));
        assertFalse(AlertProcessingService.favoritesAllow(
                Map.of("favoritesOnly", true, "favorites", List.of()), "a"));
    }
}
