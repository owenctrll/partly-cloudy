// this file handles communication with the National Weather Service API (NWS)
// it uses a rest client to request NWS /point information based on location coords
// then extracts the forecast url from the json
// the service then uses that url to request then return weather forecast data.

// to do next: implement basic caching 
package backend;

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
        String endpoint = "/points/"+ latitude + "," + longitude;

        // request NWS for JSON String result using lat + long 
        String response = restClient.get()
            .uri(endpoint)
            .retrieve()
            .body(String.class); 

        return response;
    }

    // retrieve forecast data using the URL provided by the NWS points API
    public String getForecast(double latitude, double longitude) {
        String pointsData = getPointsData(latitude, longitude);

        try{
            // use object mapper to convert JSON to objects 
            JsonNode root = objectMapper.readTree(pointsData);

            String forecastUrl = root.get("properties").get("forecast").asText();
            
            String forecastData = restClient.get()
                .uri(forecastUrl)
                .retrieve()
                .body(String.class);

            return forecastData;
        } catch (JsonProcessingException exception) {
            throw new RuntimeException("Could not parse response");
        }
    }

}