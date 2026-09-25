package backend.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import backend.model.WeatherAlert;
import backend.service.NwsService;

@RestController
public class WeatherController {

    private final NwsService nwsService;

    public WeatherController(NwsService nwsService) {
        this.nwsService = nwsService;
    }

    @GetMapping("/api/weather/alerts")
    public List<WeatherAlert> getAlerts(
            @RequestParam double lat,
            @RequestParam double lon) {

        return nwsService.getActiveAlerts(lat, lon);
    }

    /*this is a test endpoint to verify that the service is working correctly. 
    It uses hardcoded coordinates for testing purposes.

    @GetMapping("/api/weather/test-alerts")
    public String testAlerts() {
        double latitude = 36.1156;
        double longitude = -97.0584;

        return nwsService.getActiveAlerts(latitude, longitude);
    }*/
}