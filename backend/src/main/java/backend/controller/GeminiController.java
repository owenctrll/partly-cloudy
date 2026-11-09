package backend.controller;

import backend.model.GeminiSummary;
import backend.service.GeminiService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/ai")
public class GeminiController {

    private final GeminiService geminiService;

    public GeminiController(GeminiService geminiService) {
        this.geminiService = geminiService;
    }

    @GetMapping("/summary")
    public GeminiSummary getSummary(
            @RequestParam double lat,
            @RequestParam double lon) {

        // isFinite rejects NaN/Infinity, which pass the range checks below.
        if (!Double.isFinite(lat) || !Double.isFinite(lon)
                || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid latitude or longitude");
        }

        return geminiService.getSummaryForLocation(lat, lon);
    }
}
