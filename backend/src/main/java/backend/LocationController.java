package backend;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@RestController 
@RequestMapping("/api/locations")
public class LocationController {
    @GetMapping("/test")
    public Location getTestLocation(){
        Location location = new Location(
            "Stillwater, OK",
            "test-place-Id",
            36.1156,
            -97.0584

        );
        return location;
    }

    @PostMapping
public Location addLocation(@RequestBody LocationRequest request) {
    Location location = new Location(
            request.getName(),
            request.getPlaceId(),
            request.getLatitude(),
            request.getLongitude()
    );

    return location;
    }  
}
