package backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

// Station choice during a storm. The main case is 2026-11-02, when Stillwater
// showed Cushing's "Cloudy" while it stormed, because Stillwater's own report
// had left out wind, humidity and dew point.
class ForecastServiceStationTest {

    private static final double STILLWATER_LAT = 36.1156;
    private static final double STILLWATER_LON = -97.0584;

    private static final String KSWO = station("KSWO", 36.1612, -97.0857);  // about 6 km
    private static final String KCUH = station("KCUH", 35.95, -96.77);      // about 32 km
    private static final String KPNC = station("KPNC", 36.73, -97.10);      // about 68 km
    private static final String KFAR = station("KFAR", 37.5, -97.0);        // over 80 km

    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<String, String> reports = new HashMap<>();
    private final List<String> requested = new ArrayList<>();

    private final ForecastService service = new ForecastService(new WeatherCache()) {
        @Override
        JsonNode getJson(String url) {
            requested.add(url);
            String report = reports.get(url);
            if (report == null) {
                throw new RuntimeException("Station is down");
            }
            return mapper.readTree(report);
        }
    };

    @Test
    void closestRecentStationWinsAndItsGapsAreFilled() {
        report("KSWO", full(10).without("relativeHumidity", "windSpeed", "windDirection", "dewpoint")
                .description("Thunderstorm"));
        report("KCUH", full(20).description("Cloudy").temperature(10));

        ForecastService.StationResult result = choose(KCUH, KSWO);

        assertEquals("KSWO", result.stationId);
        assertEquals("Thunderstorm", result.weather.getDescription());
        assertEquals(68.0, result.weather.getTemperature(), 0.01);
        assertEquals(80.0, result.weather.getHumidity());
        assertEquals(10.0, result.weather.getWindSpeed(), 0.01);
        assertEquals(270.0, result.weather.getWindDirection());
        assertNotNull(result.weather.getDewPoint());
        assertEquals(timeOf(10), result.weather.getObservationTime().substring(0, 16));
    }

    @Test
    void completeClosestReportNeedsNoOtherStation() {
        report("KSWO", full(10));
        report("KCUH", full(10));

        assertEquals("KSWO", choose(KSWO, KCUH).stationId);
        assertEquals(1, requested.size());
    }

    @Test
    void staleClosestReportIsSkipped() {
        report("KSWO", full(180).description("Clear"));
        report("KCUH", full(10).description("Cloudy"));

        ForecastService.StationResult result = choose(KSWO, KCUH);

        assertEquals("KCUH", result.stationId);
        assertEquals("Cloudy", result.weather.getDescription());
    }

    @Test
    void stationThatIsDownIsSkipped() {
        report("KCUH", full(10));

        assertEquals("KCUH", choose(KSWO, KCUH).stationId);
    }

    @Test
    void reportWithoutATemperatureGivesWayButItsDataIsStillUsed() {
        report("KSWO", full(10).without("temperature").pressure(100000));
        report("KCUH", full(10).without("barometricPressure").description("Cloudy"));

        ForecastService.StationResult result = choose(KSWO, KCUH);

        assertEquals("KCUH", result.stationId);
        assertEquals(68.0, result.weather.getTemperature(), 0.01);
        assertEquals(29.53, result.weather.getPressure(), 0.01);
    }

    @Test
    void reportWithoutAConditionGivesWay() {
        report("KSWO", full(10).without("textDescription"));
        report("KCUH", full(10).description("Rain"));

        ForecastService.StationResult result = choose(KSWO, KCUH);

        assertEquals("KCUH", result.stationId);
        assertEquals("Rain", result.weather.getDescription());
    }

    @Test
    void windSpeedAndDirectionComeFromTheSameStation() {
        report("KSWO", full(10).without("windSpeed"));
        report("KCUH", full(10).wind(32.18, 90));

        ForecastService.StationResult result = choose(KSWO, KCUH);

        assertEquals(20.0, result.weather.getWindSpeed(), 0.01);
        assertEquals(90.0, result.weather.getWindDirection());
    }

    @Test
    void calmReportKeepsItsSpeedWithoutBorrowingADirection() {
        report("KSWO", full(10).without("windDirection").wind(0, null));
        report("KCUH", full(10).wind(32.18, 90));

        ForecastService.StationResult result = choose(KSWO, KCUH);

        assertEquals(0.0, result.weather.getWindSpeed());
        assertNull(result.weather.getWindDirection());
        assertEquals(1, requested.size());
    }

    @Test
    void gapsFillFromTheNextClosestStationFirst() {
        report("KSWO", full(10).without("dewpoint"));
        report("KCUH", full(10).without("dewpoint"));
        report("KPNC", full(10).dewpoint(5));

        ForecastService.StationResult result = choose(KPNC, KSWO, KCUH);

        assertEquals("KSWO", result.stationId);
        assertEquals(41.0, result.weather.getDewPoint(), 0.01);
        assertEquals(3, requested.size());
    }

    @Test
    void stationsTooFarAwayAreIgnored() {
        report("KFAR", full(10));

        assertNull(choose(KFAR));
    }

    @Test
    void noRecentReportsMeansNoCurrentConditions() {
        report("KSWO", full(180));
        report("KCUH", full(200));

        assertNull(choose(KSWO, KCUH));
    }

    private ForecastService.StationResult choose(String... stations) {
        return service.chooseBestStation(
                mapper.readTree("[" + String.join(",", stations) + "]"),
                STILLWATER_LAT,
                STILLWATER_LON);
    }

    private void report(String stationId, Report report) {
        reports.put(
                "https://api.weather.gov/stations/" + stationId + "/observations/latest",
                report.toJson());
    }

    private static String station(String id, double lat, double lon) {
        return """
                {"properties":{"stationIdentifier":"%s"},"geometry":{"coordinates":[%f,%f]}}
                """.formatted(id, lon, lat);
    }

    private static Report full(int minutesOld) {
        return new Report(minutesOld);
    }

    private static String timeOf(int minutesOld) {
        return Instant.now().minus(Duration.ofMinutes(minutesOld)).toString().substring(0, 16);
    }

    // A station's report as NWS sends it, starting with every field present.
    private static class Report {
        private final Map<String, String> fields = new HashMap<>();
        private final String timestamp;

        Report(int minutesOld) {
            timestamp = Instant.now().minus(Duration.ofMinutes(minutesOld)).toString();
            description("Partly Cloudy");
            temperature(20);
            wind(16.09344, 270);
            measurement("relativeHumidity", 80, "wmoUnit:percent");
            pressure(101325);
            dewpoint(15);
        }

        Report description(String text) {
            fields.put("textDescription", "\"" + text + "\"");
            return this;
        }

        Report temperature(double celsius) {
            return measurement("temperature", celsius, "wmoUnit:degC");
        }

        Report dewpoint(double celsius) {
            return measurement("dewpoint", celsius, "wmoUnit:degC");
        }

        Report pressure(double pascals) {
            return measurement("barometricPressure", pascals, "wmoUnit:Pa");
        }

        Report wind(double kmPerHour, Integer direction) {
            measurement("windSpeed", kmPerHour, "wmoUnit:km_h-1");
            if (direction != null) {
                measurement("windDirection", direction, "wmoUnit:degree_(angle)");
            }
            return this;
        }

        // Storm reports send these as null values, so that's what's used here.
        Report without(String... names) {
            for (String name : names) {
                fields.put(name, name.equals("textDescription") ? "\"\"" : "{\"value\":null}");
            }
            return this;
        }

        private Report measurement(String name, double value, String unit) {
            fields.put(name, "{\"value\":%f,\"unitCode\":\"%s\"}".formatted(value, unit));
            return this;
        }

        String toJson() {
            StringBuilder json = new StringBuilder("{\"properties\":{\"timestamp\":\"" + timestamp + "\"");
            fields.forEach((name, value) -> json.append(",\"").append(name).append("\":").append(value));
            return json.append("}}").toString();
        }
    }
}
