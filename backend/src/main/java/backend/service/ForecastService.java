package backend.service;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import backend.model.CurrentWeather;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class ForecastService {

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    public CurrentWeather getCurrentWeather(
            double latitude, double longitude) {

        // Validate the coordinates before making API requests
        if (!Double.isFinite(latitude) || !Double.isFinite(longitude)
                || latitude < -90 || latitude > 90
                || longitude < -180 || longitude > 180) {
            throw new IllegalArgumentException(
                    "Invalid latitude or longitude");
        }

        try {
            // Find the NWS observation stations for these coordinates
            String pointsUrl = "https://api.weather.gov/points/"
                    + latitude + "," + longitude;

            String pointsResponse =
                    restTemplate.getForObject(pointsUrl, String.class);

            if (pointsResponse == null) {
                throw new RuntimeException(
                        "NWS returned an empty points response");
            }

            JsonNode pointsRoot = objectMapper.readTree(pointsResponse);
            JsonNode stationUrlNode = pointsRoot.at(
                    "/properties/observationStations");

            if (stationUrlNode.isMissingNode()
                    || stationUrlNode.isNull()) {
                throw new RuntimeException(
                        "NWS did not provide an observation station URL");
            }

            // Retrieve the available observation stations
            String stationsResponse = restTemplate.getForObject(
                    stationUrlNode.asText(), String.class);

            if (stationsResponse == null) {
                throw new RuntimeException(
                        "NWS returned an empty stations response");
            }

            JsonNode stationsRoot =
                    objectMapper.readTree(stationsResponse);
            JsonNode features = stationsRoot.get("features");

            if (features == null || !features.isArray()
                    || features.isEmpty()) {
                throw new RuntimeException(
                        "No NWS observation stations were found");
            }

            // Get the identifier of the first available station
            // Find the observation station closest to the requested coordinates
            JsonNode closestStation = null;
            double closestDistance = Double.MAX_VALUE;

            for (JsonNode station : features) {

                // Each station's coordinates are stored as [longitude, latitude]
                JsonNode coordinates = station.path("geometry").path("coordinates");

                if (!coordinates.isArray() || coordinates.size() < 2
                        || !coordinates.get(0).isNumber()
                        || !coordinates.get(1).isNumber()) {
                    continue;
                }

                double stationLongitude = coordinates.get(0).doubleValue();
                double stationLatitude = coordinates.get(1).doubleValue();

                // Calculate distance between the requested location and this station
                double distance = calculateDistance(
                        latitude, longitude,
                        stationLatitude, stationLongitude);

                // Keep the closest station found so far
                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestStation = station;
                }
            }

            if (closestStation == null) {
                throw new RuntimeException(
                        "No observation stations with valid coordinates were found");
            }

            // Get the identifier of the closest station
            String stationId = getText(
                    closestStation.path("properties"), "stationIdentifier");

            if (stationId == null || stationId.isBlank()) {
                throw new RuntimeException(
                        "Closest station does not have a station identifier");
            }

            // Temporary debugging to verify the selected station
            System.out.println("Selected station: " + stationId);
            System.out.println("Distance from location: "
                    + String.format("%.2f km", closestDistance));

            // Request the station's latest weather observation
            String observationUrl =
                    "https://api.weather.gov/stations/"
                    + stationId + "/observations/latest";

            String observationResponse =
                    restTemplate.getForObject(
                            observationUrl, String.class);

            if (observationResponse == null) {
                throw new RuntimeException(
                        "NWS returned an empty observation response");
            }

            JsonNode observationRoot =
                    objectMapper.readTree(observationResponse);
            JsonNode properties = observationRoot.path("properties");

            // Convert the NWS response into our weather model
            CurrentWeather weather = new CurrentWeather();

            // NWS temperature is reported in Celsius
            weather.setTemperature(getMeasurement(
                    properties, "temperature"));

            // Relative humidity is reported as a percentage
            weather.setHumidity(getMeasurement(
                    properties, "relativeHumidity"));

            // NWS wind speed is reported in meters per second.
            // Convert it to kilometers per hour for the app.
            Double windSpeed = getMeasurement(
                    properties, "windSpeed");

            if (windSpeed != null) {
                windSpeed = windSpeed * 3.6;
            }

            weather.setWindSpeed(windSpeed);

            // Wind direction is reported in degrees
            weather.setWindDirection(getMeasurement(
                    properties, "windDirection"));

            weather.setDescription(getText(
                    properties, "textDescription"));

            weather.setObservationTime(getText(
                    properties, "timestamp"));

            return weather;

        } catch (Exception e) {
            throw new RuntimeException(
                    "Failed to retrieve current weather from NWS", e);
        }
    }

    // Safely retrieve a text field from a JSON object
    private String getText(JsonNode node, String field) {
        JsonNode value = node.get(field);

        if (value == null || value.isNull()) {
            return null;
        }

        return value.asText();
    }

    // Retrieve a measurement's numeric value.
    // NWS measurements are objects containing a "value" field.
    private Double getMeasurement(JsonNode properties, String field) {
        JsonNode measurement = properties.path(field);
        JsonNode value = measurement.get("value");

        if (value == null || value.isNull()
                || !value.isNumber()) {
            return null;
        }

        return value.doubleValue();
    }
    // Calculate the distance between two coordinates in kilometers
    private double calculateDistance(
            double lat1, double lon1,
            double lat2, double lon2) {

        final double EARTH_RADIUS_KM = 6371.0;

        double latDifference = Math.toRadians(lat2 - lat1);
        double lonDifference = Math.toRadians(lon2 - lon1);

        double a = Math.sin(latDifference / 2)
                * Math.sin(latDifference / 2)
                + Math.cos(Math.toRadians(lat1))
                * Math.cos(Math.toRadians(lat2))
                * Math.sin(lonDifference / 2)
                * Math.sin(lonDifference / 2);

        double c = 2 * Math.atan2(
                Math.sqrt(a), Math.sqrt(1 - a));

        return EARTH_RADIUS_KM * c;
    }
}