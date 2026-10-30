/**
 * LocationService.java part of the LocationIQ API integration.
 * 
 * This service class provides functionality to search for locations using the LocationIQ API.
 * It handles input validation, constructs the API request, and processes the response to return
 * a list of location results.
 */

package backend.service;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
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

    // LocationIQ returns full state names; the app saves and shows
    // two-letter codes (e.g. "Stillwater, OK").
    private static final Map<String, String> STATE_CODES = Map.ofEntries(
            Map.entry("Alabama", "AL"), Map.entry("Alaska", "AK"),
            Map.entry("Arizona", "AZ"), Map.entry("Arkansas", "AR"),
            Map.entry("California", "CA"), Map.entry("Colorado", "CO"),
            Map.entry("Connecticut", "CT"), Map.entry("Delaware", "DE"),
            Map.entry("District of Columbia", "DC"), Map.entry("Florida", "FL"),
            Map.entry("Georgia", "GA"), Map.entry("Hawaii", "HI"),
            Map.entry("Idaho", "ID"), Map.entry("Illinois", "IL"),
            Map.entry("Indiana", "IN"), Map.entry("Iowa", "IA"),
            Map.entry("Kansas", "KS"), Map.entry("Kentucky", "KY"),
            Map.entry("Louisiana", "LA"), Map.entry("Maine", "ME"),
            Map.entry("Maryland", "MD"), Map.entry("Massachusetts", "MA"),
            Map.entry("Michigan", "MI"), Map.entry("Minnesota", "MN"),
            Map.entry("Mississippi", "MS"), Map.entry("Missouri", "MO"),
            Map.entry("Montana", "MT"), Map.entry("Nebraska", "NE"),
            Map.entry("Nevada", "NV"), Map.entry("New Hampshire", "NH"),
            Map.entry("New Jersey", "NJ"), Map.entry("New Mexico", "NM"),
            Map.entry("New York", "NY"), Map.entry("North Carolina", "NC"),
            Map.entry("North Dakota", "ND"), Map.entry("Ohio", "OH"),
            Map.entry("Oklahoma", "OK"), Map.entry("Oregon", "OR"),
            Map.entry("Pennsylvania", "PA"), Map.entry("Rhode Island", "RI"),
            Map.entry("South Carolina", "SC"), Map.entry("South Dakota", "SD"),
            Map.entry("Tennessee", "TN"), Map.entry("Texas", "TX"),
            Map.entry("Utah", "UT"), Map.entry("Vermont", "VT"),
            Map.entry("Virginia", "VA"), Map.entry("Washington", "WA"),
            Map.entry("West Virginia", "WV"), Map.entry("Wisconsin", "WI"),
            Map.entry("Wyoming", "WY"));

    public List<LocationIQResult> searchLocations(String query) {
        if (query == null || query.isBlank()) {
            throw new IllegalArgumentException(
                    "Location search cannot be empty.");
        }

        if (query.length() > 200) {
            throw new IllegalArgumentException(
                    "Location search must be 200 characters or fewer.");
        }

        // Uses LocationIQ's autocomplete, which is built for search-as-you-
        // type and only returns places. The regular /v1/search reads a query
        // like "Kansas City" or "Oklahoma City" as the state and returns
        // only the state, which isn't a city and gets skipped below, so those
        // cities couldn't be found without adding ", MO".
        //
        // Passed to RestTemplate as a URI, not a String: a String is treated
        // as a template and encoded again ("New York" -> New%2520York).
        URI url = UriComponentsBuilder
                .fromUriString("https://us1.locationiq.com/v1/autocomplete")
                .queryParam("key", apiKey)
                .queryParam("q", query.trim())
                .queryParam("limit", 5)
                .queryParam("countrycodes", "us")
                // Cities, towns and villages only: no states, counties,
                // roads or buildings.
                .queryParam("tag", "place:city,place:town,place:village")
                // Always fill address.city (from town/village/etc. when
                // there's no city).
                .queryParam("normalizecity", 1)
                .build()
                .encode()
                .toUri();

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
                JsonNode cityNode = result.path("address").path("city");
                JsonNode placeNameNode = result.path("address").path("name");
                JsonNode stateNode = result.path("address").path("state");
                JsonNode placeIdNode = result.path("place_id");

                if (latNode.isMissingNode() || latNode.isNull()
                        || lonNode.isMissingNode() || lonNode.isNull()
                        || nameNode.isMissingNode() || nameNode.isNull()) {
                    continue;
                }

                // Skip results that can't be saved as a city, such as a
                // whole state or county.
                String stateCode = STATE_CODES.get(stateNode.asText(""));
                String city = cityName(cityNode.asText(""), placeNameNode.asText(""));
                if (city.isBlank() || stateCode == null) {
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
                        nameNode.asText(), city, stateCode,
                        placeIdNode.asText(""), latitude, longitude));
            }

            return locations;

        } catch (HttpClientErrorException.NotFound e) {
            // LocationIQ answers "nothing matched" with a 404. That's an
            // empty result, not a failure.
            return List.of();

        } catch (Exception e) {
            throw new RuntimeException(
                    "Failed to search for locations using LocationIQ.", e);
        }
    }

    // The place's own name when address.city is just a longer official
    // version of it: "Honolulu", not OpenStreetMap's "Urban Honolulu".
    // Otherwise address.city, so "Village of Stillwater" stays "Stillwater".
    private static String cityName(String city, String placeName) {
        if (!placeName.isBlank() && city.contains(placeName)) {
            return placeName;
        }
        return city;
    }
}
