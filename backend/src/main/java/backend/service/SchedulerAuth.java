package backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import com.google.api.client.json.webtoken.JsonWebSignature;
import com.google.auth.oauth2.TokenVerifier;

/**
 * Checks that a request really comes from our Cloud Scheduler job.
 *
 * Cloud Scheduler attaches a Google-signed OIDC token
 * for a service account we choose. This class verifies the token's signature,
 * expiry and audience, and that it was issued for the one service account
 * allowed to trigger alert processing.
 *
 * Configuration (environment variables on Cloud Run):
 *   SCHEDULER_AUDIENCE         the Cloud Run service URL (same as the job's audience)
 *   SCHEDULER_SERVICE_ACCOUNT  e.g. alert-scheduler@PROJECT_ID.iam.gserviceaccount.com
 *
 * If either is missing the endpoint is closed (it never fails open).
 */
@Component
public class SchedulerAuth {

    private static final String GOOGLE_ISSUER = "https://accounts.google.com";

    @Value("${SCHEDULER_AUDIENCE:}")
    private String audience;

    @Value("${SCHEDULER_SERVICE_ACCOUNT:}")
    private String allowedServiceAccount;

    // Throws a ResponseStatusException (401/403/503) unless the header is valid.
    public void verify(String authorizationHeader) {

        if (audience.isBlank() || allowedServiceAccount.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Scheduler authentication is not configured");
        }

        if (authorizationHeader == null
                || !authorizationHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Bearer token required");
        }

        String token = authorizationHeader.substring(7).trim();

        try {
            // Verifies Google's signature, the expiry, the issuer and the audience.
            JsonWebSignature jws = TokenVerifier.newBuilder()
                    .setAudience(audience)
                    .setIssuer(GOOGLE_ISSUER)
                    .build()
                    .verify(token);

            Object email = jws.getPayload().get("email");
            Object emailVerified = jws.getPayload().get("email_verified");

            // Only our scheduler's service account may trigger processing.
            if (!Boolean.TRUE.equals(emailVerified)
                    || email == null
                    || !allowedServiceAccount.equalsIgnoreCase(email.toString())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "Caller is not allowed to run alert processing");
            }

        } catch (TokenVerifier.VerificationException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Invalid or expired token");
        }
    }
}