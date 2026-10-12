// this file handles communication with the National Weather Service API (NWS)
// it uses a rest client to request NWS /point information based on location coords
// then extracts the forecast url from the json
// the service then uses that url to request then return weather forecast data.

// added basic caching for points and forecast data to reduce NWS requests
package backend;

import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import com.fasterxml.jackson.core.JsonProcessingException;

@Service 
public class WeatherService {
    
    // declare restclient for making HTTP requests
    private final RestClient restClient;

    // object mapper for mapping JSON strings to objects for data access
    private final ObjectMapper objectMapper = new ObjectMapper();

    // Cache holds NWS request and time of fetch
    private static class CacheEntry {
        final String data;
        final long timestamp;

        CacheEntry(String data, long timestamp) {
            this.data = data;
            this.timestamp = timestamp;
        }
    }

    // Cache for points and forecast data
    private final ConcurrentHashMap<String, CacheEntry> pointsCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CacheEntry> forecastCache = new ConcurrentHashMap<>();
    
    // points lookups doesnt change often, so we can cache for 24 hours
    private static final long POINTS_CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    
    // forecasts update hourly, so we can cache for 1 hour
    private static final long FORECAST_CACHE_DURATION = 60 * 60 * 1000; // 1 hour in milliseconds
    
    // upper limit on stored locations in cache to prevent memory issues
    private static final int MAX_CACHE_SIZE = 1000; // could make smaller if memory issues arise

    // constructor for NWS requests
    public WeatherService() {
        this.restClient = RestClient.builder()
            .baseUrl("https://api.weather.gov")
            .defaultHeader("User-Agent",
                "PartlyCloudy/1.0 (contact: owen.cantrell@okstate.edu)")
            .build();
    }

    // request NWS point information using the provided coordinates
    public String getPointsData(double latitude, double longitude) {
        String key = coordinateKey(latitude, longitude);
        String endpoint = "/points/" + key;

        // check cache for existing data
        CacheEntry cached = pointsCache.get(key);
        if (cached != null && System.currentTimeMillis() - cached.timestamp < POINTS_CACHE_DURATION) {
            return cached.data;
        }

        // request NWS for JSON String result using lat + long 
        String response = restClient.get()
            .uri(endpoint)
            .retrieve()
            .body(String.class); 
        if (response != null) {
            pointsCache.put(key, new CacheEntry(response, System.currentTimeMillis()));
            dropOldCacheEntries(pointsCache, POINTS_CACHE_DURATION);
        }
        return response;
    }

    // retrieve forecast data using the URL provided by the NWS points API
    public String getForecast(double latitude, double longitude) {
        String key = coordinateKey(latitude, longitude);

        // check cache for existing forecast data
        CacheEntry cached = forecastCache.get(key);
        if (cached != null && System.currentTimeMillis() - cached.timestamp < FORECAST_CACHE_DURATION) {
            return cached.data;
        }

        String pointsData = getPointsData(latitude, longitude);
        try{
            // use object mapper to convert JSON to objects 
            JsonNode root = objectMapper.readTree(pointsData);

            String forecastUrl = root.get("properties").get("forecast").asText();
            
            String forecastData = restClient.get()
                .uri(forecastUrl)
                .retrieve()
                .body(String.class);
            if (forecastData != null) {
                forecastCache.put(key, new CacheEntry(forecastData, System.currentTimeMillis()));
                dropOldCacheEntries(forecastCache, FORECAST_CACHE_DURATION);
            }
            return forecastData;
        } catch (JsonProcessingException exception) {
            throw new RuntimeException("Could not parse response");
        }
    }

   // helper method to create a unique key for caching based on coordinates
    private String coordinateKey(double latitude, double longitude) {
        return String.format(Locale.US, "%.4f,%.4f", latitude, longitude);
    }
    
    // drops old cache entries if the cache exceeds the maximum size
    private void dropOldCacheEntries(ConcurrentHashMap<String, CacheEntry> cache, long maxAgeMillis) {
        if (cache.size() > MAX_CACHE_SIZE) {
            long currentTime = System.currentTimeMillis();
            cache.entrySet().removeIf(entry -> currentTime - entry.getValue().timestamp > maxAgeMillis);
        }
    }
}
