package backend.controller;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import backend.service.AlertProcessingService;
import backend.service.SchedulerAuth;

/**
 * Called by Cloud Scheduler about every 5 minutes:
 *   Cloud Scheduler -> POST /internal/alerts/process -> AlertProcessingService
 *
 * Work is done inside the request (not in a background thread) because Cloud Run
 * can throttle the CPU once a response has been sent. The response is returned
 * when processing finishes, so Cloud Scheduler records success or failure.
 */
@RestController
@RequestMapping("/internal/alerts")
public class AlertSchedulerController {

    private final AlertProcessingService alertProcessingService;
    private final SchedulerAuth schedulerAuth;

    public AlertSchedulerController(AlertProcessingService alertProcessingService, SchedulerAuth schedulerAuth) { 
        this.alertProcessingService = alertProcessingService;
        this.schedulerAuth = schedulerAuth;
    }

    @PostMapping("/process")
    public Map<String, Object> process(
            @RequestHeader(value = "Authorization", required = false)
            String authorizationHeader) {

        // 401 / 403 / 503 if the caller is not our scheduler.
        schedulerAuth.verify(authorizationHeader);

        long start = System.currentTimeMillis();

        try {
            boolean ran = alertProcessingService.sendAlertsToAllUsers();
            long durationMs = System.currentTimeMillis() - start;

            // A skipped run is not an error: another run is still in progress.
            return Map.of(
                    "status", ran ? "completed" : "skipped",
                    "durationMs", durationMs);

        } catch (Exception exception) {
            // A 5xx makes Cloud Scheduler record a failed attempt and lets
            // Cloud Logging alerts fire. System.err shows as ERROR in Cloud Run.
            System.err.println("Scheduled alert processing failed: " + exception.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "Alert processing failed");
        }
    }
}
