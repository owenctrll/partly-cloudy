/**
 * LocationService.java part of the LocationIQ API integration.
 * 
 * This service class provides functionality to search for locations using the LocationIQ API.
 * It handles input validation, constructs the API request, and processes the response to return
 * a list of location results.
 */

package backend.service;

import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import backend.model.LocationIQResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class LocationIQService {

    @Value("${locationiq.api-key}")
    private String apiKey;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    public List<LocationIQResult> searchLocations(String query) {
        if (query == null || query.isBlank()) {
            throw new IllegalArgumentException(
                    "Location search cannot be empty.");
        }

        if (query.length() > 200) {
            throw new IllegalArgumentException(
                    "Location search must be 200 characters or fewer.");
        }

        String url = UriComponentsBuilder
                .fromUriString("https://us1.locationiq.com/v1/search")
                .queryParam("key", apiKey)
                .queryParam("q", query.trim())
                .queryParam("format", "json")
                .queryParam("limit", 5)
                .queryParam("countrycodes", "us")
                .build()
                .encode()
                .toUriString();

        try {
            String response = restTemplate.getForObject(
                    url, String.class);

            if (response == null || response.isBlank()) {
                throw new RuntimeException(
                        "LocationIQ returned an empty response.");
            }

            JsonNode results = objectMapper.readTree(response);
            List<LocationIQResult> locations = new ArrayList<>();

            if (!results.isArray()) {
                throw new RuntimeException(
                        "LocationIQ returned an unexpected response.");
            }

            for (JsonNode result : results) {
                JsonNode latNode = result.path("lat");
                JsonNode lonNode = result.path("lon");
                JsonNode nameNode = result.path("display_name");

                if (latNode.isMissingNode() || latNode.isNull()
                        || lonNode.isMissingNode() || lonNode.isNull()
                        || nameNode.isMissingNode() || nameNode.isNull()) {
                    continue;
                }

                double latitude = Double.parseDouble(latNode.asText());
                double longitude = Double.parseDouble(lonNode.asText());

                if (!Double.isFinite(latitude)
                        || !Double.isFinite(longitude)
                        || latitude < -90 || latitude > 90
                        || longitude < -180 || longitude > 180) {
                    continue;
                }

                locations.add(new LocationIQResult(
                        nameNode.asText(), latitude, longitude));
            }

            return locations;

        } catch (Exception e) {
            throw new RuntimeException(
                    "Failed to search for locations using LocationIQ.", e);
        }
    }
}
