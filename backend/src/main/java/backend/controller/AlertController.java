package backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import backend.model.WeatherAlert;
import backend.service.NwsService;

@RestController
public class AlertController {

    private final NwsService nwsService;

    
    
    public AlertController(NwsService nwsService) {
        this.nwsService = nwsService;
    }

    @GetMapping("/api/weather/alerts")
    public List<WeatherAlert> getAlerts(
            @RequestParam double lat,
            @RequestParam double lon) {

                //Error handling, invalid longitude and latitude values
                if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid latitude or longitude");
                }
        //Calls the service to get active alerts based on the location
        return nwsService.getActiveAlerts(lat, lon);
    }

    // Alerts that ended in about the last 7 days (all NWS keeps).
    @GetMapping("/api/weather/alerts/history")
    public List<WeatherAlert> getAlertHistory(
            @RequestParam double lat,
            @RequestParam double lon) {

        if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid latitude or longitude");
        }
        return nwsService.getAlertHistory(lat, lon);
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