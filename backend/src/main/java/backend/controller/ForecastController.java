package backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import backend.model.WeatherResponse;
import backend.service.ForecastService;

@RestController
public class ForecastController {

    private final ForecastService forecastService;

    public ForecastController(ForecastService forecastService) {
        this.forecastService = forecastService;
    }

    // Return current weather conditions for the requested coordinates
    @GetMapping("/api/weather/current")
    public WeatherResponse getCurrentWeather(
            @RequestParam double lat,
            @RequestParam double lon) {

        return forecastService.getCurrentWeather(lat, lon);
    }
}