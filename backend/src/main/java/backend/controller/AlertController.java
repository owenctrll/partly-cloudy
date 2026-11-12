package backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import backend.model.WeatherAlert;
import backend.service.NwsService;

/**
 * NWS weather alerts for a location. Both endpoints return 400 for
 * out-of-range coordinates and 502 when NWS is unavailable.
 */
@RestController
public class AlertController {

    private final NwsService nwsService;

    public AlertController(NwsService nwsService) {
        this.nwsService = nwsService;
    }

    // Alerts in effect now.
    @GetMapping("/api/weather/alerts")
    public List<WeatherAlert> getAlerts(
            @RequestParam double lat,
            @RequestParam double lon) {

        validateCoordinates(lat, lon);
        return nwsService.getActiveAlerts(lat, lon);
    }

    // Alerts that ended in about the last 7 days (all NWS keeps).
    @GetMapping("/api/weather/alerts/history")
    public List<WeatherAlert> getAlertHistory(
            @RequestParam double lat,
            @RequestParam double lon) {

        validateCoordinates(lat, lon);
        return nwsService.getAlertHistory(lat, lon);
    }

    // Written this way round so NaN, which fails every comparison, is
    // rejected too.
    private static void validateCoordinates(double lat, double lon) {
        if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid latitude or longitude");
        }
    }
}
