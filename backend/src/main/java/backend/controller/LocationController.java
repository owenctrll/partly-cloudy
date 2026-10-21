/**
 * LocationController.java part of the LocationIQ API integration.
 * 
 * This controller class handles HTTP requests related to location searches. It provides an endpoint
 * to search for locations based on a query string and returns a list of location results.
 */

package backend.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import backend.model.LocationResult;
import backend.service.LocationService;

@RestController
public class LocationController {

    private final LocationService locationService;

    public LocationController(LocationService locationService) {
        this.locationService = locationService;
    }

    @GetMapping("/api/locations/search")
    public List<LocationResult> searchLocations(
            @RequestParam String query) {
        return locationService.searchLocations(query);
    }
}
