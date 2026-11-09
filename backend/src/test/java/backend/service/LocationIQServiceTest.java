package backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import backend.model.LocationIQResult;

/**
 * Checks how LocationIQ responses become search results, with LocationIQ
 * replaced by MockRestServiceServer.
 */
class LocationIQServiceTest {

    private LocationIQService service;
    private MockRestServiceServer server;

    @BeforeEach
    void setUp() {
        service = new LocationIQService();
        ReflectionTestUtils.setField(service, "apiKey", "test-key");
        RestTemplate restTemplate = (RestTemplate) ReflectionTestUtils.getField(service, "restTemplate");
        server = MockRestServiceServer.bindTo(restTemplate).build();
    }

    private void respondWith(String json) {
        server.expect(ExpectedCount.once(), requestTo(org.hamcrest.Matchers.startsWith(
                        "https://us1.locationiq.com/v1/autocomplete?key=test-key&q=")))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
    }

    @Test
    void cityResult_isReturnedWithStateCode() {
        respondWith("""
                [{"place_id":"1","display_name":"Stillwater, Payne County, Oklahoma, USA",
                  "lat":"36.1156","lon":"-97.0584",
                  "address":{"name":"Stillwater","city":"Stillwater","state":"Oklahoma"}}]
                """);

        List<LocationIQResult> results = service.searchLocations("  Stillwater ");

        assertEquals(1, results.size());
        LocationIQResult r = results.get(0);
        assertEquals("Stillwater", r.getCity());
        assertEquals("OK", r.getState());
        assertEquals("1", r.getPlaceId());
        assertEquals(36.1156, r.getLatitude());
        assertEquals(-97.0584, r.getLongitude());
        assertEquals("Stillwater, Payne County, Oklahoma, USA", r.getDisplayName());
    }

    @Test
    void longerOfficialCityName_usesPlaceName() {
        respondWith("""
                [{"place_id":"2","display_name":"Honolulu, Hawaii, USA","lat":"21.3","lon":"-157.8",
                  "address":{"name":"Honolulu","city":"Urban Honolulu","state":"Hawaii"}}]
                """);

        assertEquals("Honolulu", service.searchLocations("Honolulu").get(0).getCity());
    }

    @Test
    void unusableResults_areSkipped() {
        respondWith("""
                [{"display_name":"Oklahoma, USA","lat":"35.5","lon":"-97.5","address":{"state":"Oklahoma"}},
                 {"display_name":"Nowhere","lat":"35.5","lon":"-97.5","address":{"city":"Nowhere","state":"Ontario"}},
                 {"display_name":"Bad lat","lat":"abc","lon":"-97.5","address":{"city":"Bad","state":"Texas"}},
                 {"display_name":"Out of range","lat":"91","lon":"-97.5","address":{"city":"Far","state":"Texas"}},
                 {"display_name":"No coords","address":{"city":"Austin","state":"Texas"}},
                 {"display_name":"Tulsa, Oklahoma, USA","lat":"36.15","lon":"-95.99",
                  "address":{"city":"Tulsa","state":"Oklahoma"}}]
                """);

        List<LocationIQResult> results = service.searchLocations("test");

        assertEquals(1, results.size());
        assertEquals("Tulsa", results.get(0).getCity());
        assertEquals("", results.get(0).getPlaceId());
    }

    @Test
    void notFound_isEmptyResult() {
        server.expect(ExpectedCount.once(), requestTo(org.hamcrest.Matchers.anything()))
                .andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertTrue(service.searchLocations("zzzz").isEmpty());
    }

    @Test
    void locationIqError_isBadGatewayWithoutApiKey() {
        server.expect(ExpectedCount.once(), requestTo(org.hamcrest.Matchers.anything()))
                .andRespond(withServerError());

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.searchLocations("Stillwater"));
        assertEquals(HttpStatus.BAD_GATEWAY, e.getStatusCode());
        assertFalse(e.getMessage().contains("test-key"));
    }

    @Test
    void nonArrayResponse_isBadGateway() {
        respondWith("{\"error\":\"Invalid key\"}");

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.searchLocations("Stillwater"));
        assertEquals(HttpStatus.BAD_GATEWAY, e.getStatusCode());
    }

    @Test
    void blankOrLongQuery_isRejectedBeforeCallingLocationIq() {
        assertThrows(IllegalArgumentException.class, () -> service.searchLocations(" "));
        assertThrows(IllegalArgumentException.class, () -> service.searchLocations(null));
        assertThrows(IllegalArgumentException.class, () -> service.searchLocations("a".repeat(201)));
        server.verify();
    }
}
