package backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import backend.model.WeatherAlert;

/**
 * Checks that the public get* methods go through the cache. NwsService is a spy,
 * so the real NWS calls (fetchActiveAlerts / fetchAlertHistory) are replaced with
 * stubs and the tests count how many times they run. fetchActiveAlerts and
 * fetchAlertHistory are package-private (not private) so Mockito can stub them.
 */
class NwsServiceCacheTest {

    private static final double LAT = 36.1156;
    private static final double LON = -97.0584;

    private NwsService service;
    private final List<WeatherAlert> alerts = List.of(new WeatherAlert());

    @BeforeEach
    void setUp() {
        service = spy(new NwsService(new WeatherCache()));
    }

    @Test
    void activeAlerts_secondCallUsesCache() {
        doReturn(alerts).when(service).fetchActiveAlerts(anyDouble(), anyDouble());

        service.getActiveAlerts(LAT, LON);
        service.getActiveAlerts(LAT, LON);

        verify(service, times(1)).fetchActiveAlerts(LAT, LON);
    }

    @Test
    void alertHistory_secondCallUsesCache() {
        doReturn(alerts).when(service).fetchAlertHistory(anyDouble(), anyDouble());

        service.getAlertHistory(LAT, LON);
        service.getAlertHistory(LAT, LON);

        verify(service, times(1)).fetchAlertHistory(LAT, LON);
    }

    @Test
    void differentLocations_eachCallNws() {
        doReturn(alerts).when(service).fetchActiveAlerts(anyDouble(), anyDouble());

        service.getActiveAlerts(LAT, LON);
        service.getActiveAlerts(35.4676, -97.5164); // Oklahoma City

        verify(service, times(2)).fetchActiveAlerts(anyDouble(), anyDouble());
    }

    @Test
    void activeAlertsAndHistory_doNotShareCacheEntries() {
        doReturn(alerts).when(service).fetchActiveAlerts(anyDouble(), anyDouble());
        doReturn(alerts).when(service).fetchAlertHistory(anyDouble(), anyDouble());

        service.getActiveAlerts(LAT, LON);
        service.getAlertHistory(LAT, LON);

        verify(service, times(1)).fetchActiveAlerts(LAT, LON);
        verify(service, times(1)).fetchAlertHistory(LAT, LON);
    }

    @Test
    void nwsFailure_isNotCached() {
        doThrow(new RuntimeException("NWS down"))
                .doReturn(alerts)
                .when(service).fetchActiveAlerts(anyDouble(), anyDouble());

        assertThrows(RuntimeException.class, () -> service.getActiveAlerts(LAT, LON));
        List<WeatherAlert> result = service.getActiveAlerts(LAT, LON);

        assertEquals(alerts, result);
        verify(service, times(2)).fetchActiveAlerts(LAT, LON);
    }
}