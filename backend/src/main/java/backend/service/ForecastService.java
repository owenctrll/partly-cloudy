
package backend.service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import backend.model.CurrentWeather;
import backend.model.ForecastPeriod;
import backend.model.WeatherResponse;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class ForecastService {

        private static final String NWS_BASE = "https://api.weather.gov";
        private static final int MAX_STATIONS_TO_CHECK = 5;
        private static final double MAX_STATION_DISTANCE_KM = 80.0;
        private static final long MAX_OBSERVATION_AGE_MINUTES = 120;

        private final RestTemplate restTemplate = new RestTemplate();
        private final ObjectMapper objectMapper = new ObjectMapper();

        // WeatherCache is a shared in-memory cache for NWS responses, used to avoid repeated calls to the NWS API for the same data within a short time frame.
        private final WeatherCache weatherCache;

        public ForecastService(WeatherCache weatherCache) {
                this.weatherCache = weatherCache;
        }

        private static final long points_TTL_MILLIS = 24L * 60 * 60 * 1000; // 24 hours
        private static final long forecast_TTL_MILLIS = 10L * 60 * 1000; // 10 minutes

        public WeatherResponse getCurrentWeather(double latitude, double longitude) {
                String key = WeatherCache.key("forecast", latitude, longitude);
                return weatherCache.get(key, forecast_TTL_MILLIS, () -> fetchCurrentWeather(latitude, longitude));
        }

        // NWS /points lookup (forecast office, grid, city/state, forecast URLs),
        // cached for 24 hours. Public so other services (e.g. GeminiService)
        // share the cached copy instead of asking NWS again.
        public JsonNode getPoints(double latitude, double longitude) {
                String key = WeatherCache.key("points", latitude, longitude);
                return weatherCache.get(key, points_TTL_MILLIS, () -> getJson(NWS_BASE + "/points/" + latitude + "," + longitude));
        }

        /*
        * Retrieves current observations and forecasts for a location.
        */
        public WeatherResponse fetchCurrentWeather(
                double latitude, double longitude) {

                validateCoordinates(latitude, longitude);

                try {
                        // Step 1: Find the NWS forecast grid and related URLs.
                        JsonNode points = getPoints(latitude, longitude);
                        JsonNode pointProperties = points.path("properties");

                        String stationsUrl =
                                getText(pointProperties, "observationStations");
                        String hourlyUrl =
                                getText(pointProperties, "forecastHourly");
                        String dailyUrl =
                                getText(pointProperties, "forecast");
                        String gridUrl =
                                getText(pointProperties, "forecastGridData");

                        if (stationsUrl == null || hourlyUrl == null
                                || dailyUrl == null || gridUrl == null) {
                        throw new RuntimeException(
                                "NWS did not return all required forecast URLs.");
                        }

                        // Step 2: Select the best available nearby observation station.
                        JsonNode stations = getJson(stationsUrl);
                        StationResult selected = chooseBestStation(stations.path("features"), latitude, longitude);

                        // Step 3: Get hourly and daily forecasts for the requested
                        // coordinates, not from the selected observation station.
                        JsonNode hourlyRoot = getJson(hourlyUrl);
                        JsonNode dailyRoot = getJson(dailyUrl);
                        JsonNode gridRoot = getJson(gridUrl);

                        WeatherResponse result = new WeatherResponse();

                        if (selected != null) {
                                result.setCurrent(selected.weather);
                                result.setStationId(selected.stationId);
                                result.setStationDistanceKm(roundOneDecimal(selected.distanceKm));
                        } else {
                                result.setCurrent(null);
                                result.setStationId(null);
                                result.setStationDistanceKm(null);
                        }

                        // Step 4: Read sunrise and sunset when NWS supplies them.
                        JsonNode astronomy = pointProperties.path("astronomicalData");
                        result.setSunrise(getText(astronomy, "sunrise"));
                        result.setSunset(getText(astronomy, "sunset"));

                        // Step 5: Extract forecast periods and grid-based UV data.
                        List<ForecastPeriod> hourlyForecast = parseForecastPeriods(hourlyRoot, true);
                        List<ForecastPeriod> dailyForecast = parseForecastPeriods(dailyRoot, false);
                        result.setHourlyForecast(hourlyForecast);
                        result.setDailyForecast(dailyForecast);

                        // Current observations may be unavailable even when forecasts exist.
                        if (selected != null) {
                                selected.weather.setUvIndex(getLatestGridValue(gridRoot, "uvIndex"));

                                if (!hourlyForecast.isEmpty()) {
                                        selected.weather.setPrecipitationChance(hourlyForecast.get(0).getPrecipitationChance());
                                }
                        }

                        return result;

                } catch (Exception e) {
                        throw new RuntimeException(
                                "Failed to retrieve current weather and forecasts from NWS",
                                e);
                }
        }

        /*
        * Uses the closest station with a recent report, because during a storm
        * that's the one most likely to match what people are seeing. Storm
        * reports often leave out wind or humidity, so those gaps are filled from
        * the next closest stations instead of switching to a more complete
        * report from farther away.
        */
        StationResult chooseBestStation(
                JsonNode features, double latitude, double longitude) {

                if (!features.isArray() || features.isEmpty()) {
                        return null;
                }

                List<StationCandidate> candidates = new ArrayList<>();

                for (JsonNode feature : features) {
                        JsonNode properties = feature.path("properties");
                        JsonNode coordinates = feature.path("geometry")
                                .path("coordinates");

                        String stationId = getText(properties, "stationIdentifier");

                        // GeoJSON coordinates are [longitude, latitude].
                        if (stationId == null || !coordinates.isArray()
                                || coordinates.size() < 2
                                || !coordinates.get(0).isNumber()
                                || !coordinates.get(1).isNumber()) {
                                continue;
                        }

                        double stationLon = coordinates.get(0).doubleValue();
                        double stationLat = coordinates.get(1).doubleValue();

                        double distance = distanceKm(latitude, longitude, stationLat, stationLon);

                        // Avoid choosing a station too far from the user's location.
                        if (distance <= MAX_STATION_DISTANCE_KM) {
                                candidates.add(new StationCandidate(stationId, distance));
                        }
                }

                candidates.sort(Comparator.comparingDouble(c -> c.distanceKm));

                if (candidates.isEmpty()) {
                        return null;
                }

                StationResult best = null;
                int checked = 0;

                for (StationCandidate candidate : candidates) {
                        if (checked >= MAX_STATIONS_TO_CHECK) {
                        break;
                        }
                        checked++;

                        try {
                                String url = NWS_BASE + "/stations/"
                                        + candidate.stationId + "/observations/latest";

                                JsonNode observationRoot = getJson(url);
                                JsonNode properties = observationRoot.path("properties");

                                CurrentWeather weather = parseCurrentWeather(properties);
                                String timestamp = weather.getObservationTime();

                                // Missing or stale timestamps are not suitable for
                                // selecting a station as the current observation.
                                if (!isFresh(timestamp)) {
                                        continue;
                                }

                                StationResult report = new StationResult(
                                        candidate.stationId,
                                        candidate.distanceKm,
                                        weather);

                                if (best == null) {
                                        best = report;
                                } else if (!hasHeadline(best.weather) && hasHeadline(weather)) {
                                        // The card needs a temperature and a condition,
                                        // so a report with both takes over. What the
                                        // closer stations did report still gets used.
                                        fillMissing(weather, best.weather);
                                        best = report;
                                } else {
                                        fillMissing(best.weather, weather);
                                }

                                // Stop searching once nothing is left to fill.
                                if (isComplete(best.weather)) {
                                        break;
                                }
                        } catch (Exception e) {
                                // One unavailable station should not prevent trying others.
                                System.err.println("Could not read NWS station "
                                        + candidate.stationId + ": " + e.getMessage());
                        }
                }

                return best;
        }

        private boolean hasHeadline(CurrentWeather weather) {
                return weather.getTemperature() != null
                        && weather.getDescription() != null;
        }

        // Wind direction isn't required: calm reports don't have one.
        private boolean isComplete(CurrentWeather weather) {
                return hasHeadline(weather)
                        && weather.getHumidity() != null
                        && weather.getWindSpeed() != null
                        && weather.getPressure() != null
                        && weather.getDewPoint() != null;
        }

        private void fillMissing(CurrentWeather target, CurrentWeather source) {
                if (target.getTemperature() == null) {
                        target.setTemperature(source.getTemperature());
                }
                if (target.getDescription() == null) {
                        target.setDescription(source.getDescription());
                }
                if (target.getHumidity() == null) {
                        target.setHumidity(source.getHumidity());
                }
                if (target.getPressure() == null) {
                        target.setPressure(source.getPressure());
                }
                if (target.getDewPoint() == null) {
                        target.setDewPoint(source.getDewPoint());
                }
                // Speed and direction stay together so the wind shown is one
                // station's wind. A calm report keeps its speed and no direction.
                if (target.getWindSpeed() == null) {
                        target.setWindSpeed(source.getWindSpeed());
                        target.setWindDirection(source.getWindDirection());
                }
        }

        private CurrentWeather parseCurrentWeather(JsonNode properties) {
                CurrentWeather weather = new CurrentWeather();

                weather.setTemperature(getMeasurement(
                        properties, "temperature", "temperature"));
                weather.setHumidity(getMeasurement(
                        properties, "relativeHumidity", "humidity"));
                weather.setWindSpeed(getMeasurement(
                        properties, "windSpeed", "windSpeed"));
                weather.setWindDirection(getMeasurement(
                        properties, "windDirection", "windDirection"));
                weather.setPressure(getMeasurement(
                        properties, "barometricPressure", "pressure"));
                weather.setDewPoint(getMeasurement(
                        properties, "dewpoint", "dewpoint"));

                weather.setDescription(getText(properties, "textDescription"));
                weather.setObservationTime(getText(properties, "timestamp"));

                return weather;
        }

        /*
        * Reads a NWS measurement's value and unitCode, then converts it
        * to the units used by Partly Cloudy.
        */
        private Double getMeasurement(
                JsonNode properties, String field, String target) {

                JsonNode measurement = properties.path(field);
                JsonNode valueNode = measurement.path("value");

                if (!valueNode.isNumber() || valueNode.isNull()) {
                        return null;
                }

                double value = valueNode.doubleValue();
                String unitCode = getText(measurement, "unitCode");

                if (!Double.isFinite(value)) {
                        return null;
                }

                if (unitCode == null) {
                        return value;
                }

                switch (target) {
                        case "temperature":
                        case "dewpoint":
                        // Convert Celsius to Fahrenheit.
                        if (unitCode.contains("degC")) {
                                return value * 9.0 / 5.0 + 32.0;
                        }
                        // Already Fahrenheit.
                        return value;

                        case "windSpeed":
                        // Convert kilometers per hour to miles per hour.
                        if (unitCode.contains("km_h-1")) {
                                return value / 1.609344;
                        }
                        // Convert meters per second to miles per hour.
                        if (unitCode.contains("m_s-1")) {
                                return value * 2.236936;
                        }
                        // Convert knots to miles per hour.
                        if (unitCode.contains("kn")) {
                                return value * 1.150779;
                        }
                        // Already miles per hour.
                        return value;

                        case "humidity":
                        case "windDirection":
                        return value;

                        case "pressure":
                        // Convert pascals to inches of mercury.
                        if (unitCode.contains("inHg")) {
                                return value;
                        }
                        if (unitCode.contains("hPa")
                                || unitCode.contains("mb")) {
                                return value / 33.8638867;
                        }
                        if (unitCode.contains("Pa")) {
                                return value / 3386.38867;
                        }
                        return value;

                        default:
                        return value;
                }
        }


        /*
        * Converts NWS forecast periods to the app's ForecastPeriod model.
        */
        private List<ForecastPeriod> parseForecastPeriods(
                        JsonNode root, boolean hourly) {

                List<ForecastPeriod> periods = new ArrayList<>();
                JsonNode sourcePeriods = root.path("properties").path("periods");

                if (!sourcePeriods.isArray()) {
                        return periods;
                }

                for (JsonNode source : sourcePeriods) {

                        ForecastPeriod period = new ForecastPeriod();

                        period.setStartTime(getText(source, "startTime"));
                        period.setEndTime(getText(source, "endTime"));
                        period.setName(getText(source, "name"));

                        JsonNode temperature = source.path("temperature");

                        if (temperature.isNumber()) {
                                double tempValue = temperature.doubleValue();
                                String tempUnit = getText(source, "temperatureUnit");

                                // NWS forecast temperatures normally use F or C.
                                if ("C".equalsIgnoreCase(tempUnit)) {
                                        tempValue = tempValue * 9.0 / 5.0 + 32.0;
                                }

                                period.setTemperature(tempValue);
                        }

                        JsonNode precipitation = source.path("probabilityOfPrecipitation").path("value");

                        if (precipitation.isNumber()) {
                                period.setPrecipitationChance(precipitation.doubleValue());
                        }

                        // Always report American temperature units.
                        period.setTemperatureUnit("F");

                        // Convert forecast wind speeds to mph.
                        period.setWindSpeed(parseWindSpeed(
                                getText(source, "windSpeed")));
                        period.setWindDirection(getText(source, "windDirection"));
                        period.setDescription(getText(source, "shortForecast"));
                        period.setIcon(getText(source, "icon"));

                        // The daily forecast alternates day and night entries. A
                        // night's temperature is the low for the day before it, so
                        // nights fold into the daytime cards instead of being listed.
                        boolean isNight = !hourly && source.path("isDaytime").isBoolean()
                                && !source.path("isDaytime").booleanValue();
                        if (isNight) {
                                if (periods.isEmpty()) {
                                        // In the evening NWS starts with "Tonight" and
                                        // today's high has passed: a card with only the low.
                                        period.setLowTemperature(period.getTemperature());
                                        period.setTemperature(null);
                                        periods.add(period);
                                } else {
                                        periods.get(periods.size() - 1)
                                                .setLowTemperature(period.getTemperature());
                                }
                                continue;
                        }

                        periods.add(period);
                        if (hourly && periods.size() >= 24) {
                                break;
                        }
                }

                // NWS may return additional daytime periods; the app needs seven.
                if (!hourly && periods.size() > 7) {
                        return new ArrayList<>(periods.subList(0, 7));
                }

                return periods;
        }

        /*
        * The standard forecast windSpeed is text such as "10 mph" or
        * "15 to 20 mph", so this converts a single numeric value when possible.
        * A range is left as null rather than misleadingly returning one number.
        */
        private Double parseWindSpeed(String windSpeed) {
                if (windSpeed == null) {
                        return null;
                }

                // NWS may return a range, such as "10 to 15 mph".
                // Don't report the first number as if it were the full speed.
                String[] parts = windSpeed.trim().split("\\s+");

                if (parts.length < 2) {
                        return null;
                }

                // A range contains "to"; leave it null until the model supports
                // minimum and maximum wind speeds.
                if (windSpeed.toLowerCase().contains(" to ")) {
                        return null;
                }

                try {
                        double value = Double.parseDouble(parts[0]);
                        String unit = parts[1].toLowerCase();

                        if (unit.startsWith("mph")) {
                        return value;
                        }

                        if (unit.startsWith("km/h") || unit.startsWith("kmh")) {
                        return value / 1.609344;
                        }

                        if (unit.startsWith("m/s")) {
                        return value * 2.236936;
                        }

                        if (unit.startsWith("knot")) {
                        return value * 1.150779;
                        }

                        return null;
                } catch (NumberFormatException e) {
                        return null;
                }
        }

        /*
        * Reads the first available UV index value from NWS grid data.
        * If NWS does not include that field, returns null.
        */
        private Double getLatestGridValue(JsonNode gridRoot, String field) {
                JsonNode values = gridRoot.path("properties")
                        .path(field).path("values");

                if (!values.isArray()) {
                        return null;
                }

                for (JsonNode entry : values) {
                        JsonNode value = entry.path("value");
                                if (value.isNumber()) {
                                return value.doubleValue();
                        }
                }

                return null;
                }

                private Double getNestedNumber(
                        JsonNode node, String parent, String child) {

                JsonNode value = node.path(parent).path(child);

                if (!value.isNumber() || value.isNull()) {
                        return null;
                }

                return value.doubleValue();
                }

                private boolean isFresh(String timestamp) {
                if (timestamp == null) return false;

                try {
                        Instant observedAt = Instant.parse(timestamp);
                        Duration age = Duration.between(observedAt, Instant.now());

                        return !age.isNegative()
                                && age.toMinutes() <= MAX_OBSERVATION_AGE_MINUTES;
                } catch (Exception e) {
                        return false;
                }
        }

        JsonNode getJson(String url) {
                HttpHeaders headers = new HttpHeaders();
                headers.set("User-Agent",
                        "PartlyCloudy/1.0 (your-email@example.com)");
                headers.setAccept(List.of(MediaType.parseMediaType(
                        "application/geo+json")));

                HttpEntity<Void> request = new HttpEntity<>(headers);

                ResponseEntity<String> response = restTemplate.exchange(
                        url, HttpMethod.GET, request, String.class);

                String body = response.getBody();

                if (body == null || body.isBlank()) {
                        throw new RuntimeException("NWS returned an empty response.");
                }

                try {
                        return objectMapper.readTree(body);
                } catch (Exception e) {
                        throw new RuntimeException(
                                "Could not parse the NWS response as JSON.", e);
                }
                }

                private String getText(JsonNode node, String field) {
                JsonNode value = node.path(field);

                if (value.isMissingNode() || value.isNull()) {
                        return null;
                }

                String text = value.asText();
                return text.isBlank() ? null : text;
                }

                private void validateCoordinates(double latitude, double longitude) {
                if (!Double.isFinite(latitude) || !Double.isFinite(longitude)
                        || latitude < -90 || latitude > 90
                        || longitude < -180 || longitude > 180) {
                        throw new IllegalArgumentException(
                                "Invalid latitude or longitude.");
                }
        }

        private double distanceKm(
                double lat1, double lon1, double lat2, double lon2) {

                double earthRadiusKm = 6371.0;

                double latDistance = Math.toRadians(lat2 - lat1);
                double lonDistance = Math.toRadians(lon2 - lon1);

                double a = Math.sin(latDistance / 2) * Math.sin(latDistance / 2)
                        + Math.cos(Math.toRadians(lat1))
                        * Math.cos(Math.toRadians(lat2))
                        * Math.sin(lonDistance / 2)
                        * Math.sin(lonDistance / 2);

                return earthRadiusKm * 2 * Math.atan2(
                        Math.sqrt(a), Math.sqrt(1 - a));
        }

        private double roundOneDecimal(double value) {
                return Math.round(value * 10.0) / 10.0;
        }

        private static class StationCandidate {
                private final String stationId;
                private final double distanceKm;

                private StationCandidate(String stationId, double distanceKm) {
                        this.stationId = stationId;
                        this.distanceKm = distanceKm;
                }
        }

        static class StationResult {
                final String stationId;
                final double distanceKm;
                final CurrentWeather weather;

                private StationResult(
                        String stationId, double distanceKm, CurrentWeather weather) {
                        this.stationId = stationId;
                        this.distanceKm = distanceKm;
                        this.weather = weather;
                }
        }
}
