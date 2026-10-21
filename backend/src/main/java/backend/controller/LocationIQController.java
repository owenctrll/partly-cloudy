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

import backend.model.LocationIQResult;
import backend.service.LocationIQService;

@RestController
public class LocationIQController {

    private final LocationIQService locationService;

    public LocationIQController(LocationIQService locationService) {
        this.locationService = locationService;
    }

    @GetMapping("/api/locations/search")
    public List<LocationIQResult> searchLocations(
            @RequestParam String query) {
        return locationService.searchLocations(query);
    }
}
