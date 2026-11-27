/**
 * LocationIQService.java part of the LocationIQ API integration.
 *
 * This service class provides functionality to search for locations using the LocationIQ API.
 * It handles input validation, constructs the API request, and processes the response to return
 * a list of location results.
 */

package backend.service;

import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import backend.model.LocationIQResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class LocationIQService {

    private static final Logger log = LoggerFactory.getLogger(LocationIQService.class);

    private static final String AUTOCOMPLETE_URL = "https://us1.locationiq.com/v1/autocomplete";
    private static final int MAX_QUERY_LENGTH = 200;
    private static final int MAX_RESULTS = 5;

    // Search runs as the user types, so a slow LocationIQ should fail fast
    // instead of holding the request (and a server thread) open.
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(10);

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

    @Value("${locationiq.api-key}")
    private String apiKey;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public LocationIQService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT);
        factory.setReadTimeout(READ_TIMEOUT);
        this.restTemplate = new RestTemplate(factory);
    }

    /**
     * Up to 5 US cities, towns or villages matching the query.
     *
     * @throws IllegalArgumentException if the query is blank or too long
     * @throws ResponseStatusException (502) if LocationIQ can't be reached
     *         or sends back something unusable
     */
    public List<LocationIQResult> searchLocations(String query) {
        if (query == null || query.isBlank()) {
            throw new IllegalArgumentException("Location search cannot be empty.");
        }

        if (query.length() > MAX_QUERY_LENGTH) {
            throw new IllegalArgumentException(
                    "Location search must be " + MAX_QUERY_LENGTH + " characters or fewer.");
        }

        try {
            String response = restTemplate.getForObject(buildUrl(query.trim()), String.class);
            if (response == null || response.isBlank()) {
                throw upstreamFailure("LocationIQ returned an empty response", null);
            }
            return parseResults(response);

        } catch (HttpClientErrorException.NotFound e) {
            // LocationIQ answers "nothing matched" with a 404. That's an
            // empty result, not a failure.
            return List.of();

        } catch (HttpStatusCodeException e) {
            // e.g. 401 bad key, 429 rate limited.
            throw upstreamFailure("LocationIQ returned " + e.getStatusCode().value(), e);

        } catch (ResourceAccessException e) {
            // Timeouts and connection errors. Its message contains the full
            // request URL, API key included, so only the underlying I/O error
            // is kept.
            throw upstreamFailure("Could not reach LocationIQ", e.getCause());

        } catch (RestClientException e) {
            throw upstreamFailure("LocationIQ request failed", e);
        }
    }

    private URI buildUrl(String query) {
        // Uses LocationIQ's autocomplete, which is built for search-as-you-
        // type and only returns places. The regular /v1/search reads a query
        // like "Kansas City" or "Oklahoma City" as the state and returns
        // only the state, which isn't a city and gets skipped below, so those
        // cities couldn't be found without adding ", MO".
        //
        // Passed to RestTemplate as a URI, not a String: a String is treated
        // as a template and encoded again ("New York" -> New%2520York).
        return UriComponentsBuilder
                .fromUriString(AUTOCOMPLETE_URL)
                .queryParam("key", apiKey)
                .queryParam("q", query)
                .queryParam("limit", MAX_RESULTS)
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
    }

    private List<LocationIQResult> parseResults(String response) {
        JsonNode results;
        try {
            results = objectMapper.readTree(response);
        } catch (Exception e) {
            throw upstreamFailure("LocationIQ returned invalid JSON", e);
        }

        if (!results.isArray()) {
            throw upstreamFailure("LocationIQ returned an unexpected response", null);
        }

        List<LocationIQResult> locations = new ArrayList<>();
        for (JsonNode result : results) {
            LocationIQResult location = toLocation(result);
            if (location != null && !isDuplicate(location, locations)) {
                locations.add(location);
            }
        }
        return locations;
    }

    // LocationIQ sometimes returns one town twice (e.g. its center and its
    // boundary), which showed up as two identical "Taunton, MA" rows. Two
    // results are the same place when they have the same city and state
    // and sit within about 15 km of each other; same-named towns farther
    // apart in one state are kept.
    private static final double SAME_PLACE_DEGREES = 0.15;

    private static boolean isDuplicate(LocationIQResult location, List<LocationIQResult> kept) {
        for (LocationIQResult other : kept) {
            if (other.getCity().equalsIgnoreCase(location.getCity())
                    && other.getState().equals(location.getState())
                    && Math.abs(other.getLatitude() - location.getLatitude()) < SAME_PLACE_DEGREES
                    && Math.abs(other.getLongitude() - location.getLongitude()) < SAME_PLACE_DEGREES) {
                return true;
            }
        }
        return false;
    }

    // One LocationIQ result as a LocationIQResult, or null when it can't be
    // saved as a city (missing fields, a whole state or county, bad
    // coordinates).
    private static LocationIQResult toLocation(JsonNode result) {
        JsonNode address = result.path("address");

        String displayName = textOrNull(result.path("display_name"));
        Double latitude = coordinate(result.path("lat"), 90);
        Double longitude = coordinate(result.path("lon"), 180);
        String stateCode = STATE_CODES.get(address.path("state").asText(""));
        String city = cityName(address.path("city").asText(""), address.path("name").asText(""));

        if (displayName == null || latitude == null || longitude == null
                || stateCode == null || city.isBlank()) {
            return null;
        }

        return new LocationIQResult(
                displayName, city, stateCode,
                result.path("place_id").asText(""), latitude, longitude);
    }

    // LocationIQ sends coordinates as strings. Null when missing, not a
    // number, or outside -limit..limit.
    private static Double coordinate(JsonNode node, double limit) {
        String text = textOrNull(node);
        if (text == null) {
            return null;
        }
        try {
            double value = Double.parseDouble(text);
            // Written this way round so NaN fails too.
            return value >= -limit && value <= limit ? value : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String textOrNull(JsonNode node) {
        return node.isMissingNode() || node.isNull() ? null : node.asText();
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

    // Logged here because Spring doesn't log the cause of a
    // ResponseStatusException, and the app only sees "502".
    private static ResponseStatusException upstreamFailure(String message, Throwable cause) {
        log.warn("Location search failed: {}", message, cause);
        return new ResponseStatusException(
                HttpStatus.BAD_GATEWAY, "Location search is unavailable right now.", cause);
    }
}
