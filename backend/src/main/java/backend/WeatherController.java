// WeatherController handles HTTP requests for weather information coming from the fron end
// it uses WeatherService to retrieve forecast data from NWS and returns the response to the client
// currently just using a test endpoint for hardcoded data

// to do next: connect weather requests to saved user locations and add authentication

package backend;

import org.springframework.web.bind.annotation.*;

@RestController 
@RequestMapping("/api/weather")
public class WeatherController {
    
    private final WeatherService weatherService;


    public WeatherController(WeatherService weatherService) {
        this.weatherService = weatherService;
    }

    // test endpoint for stillwater, okw
    @GetMapping("/test")
    public String testWeather() {
        return weatherService.getForecast(36.1156, -97.0584);
    }

    @GetMapping("forecast")
    public String getForecast(
        @RequestParam double latitude,
        @RequestParam double longitude) {

        return weatherService.getForecast(latitude, longitude);
    }
    
}
