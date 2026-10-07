package backend.service;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import backend.model.WeatherAlert;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;


@Service
public class NwsService {
    // RestTemplate for making HTTP requests
    private final RestTemplate restTemplate = new RestTemplate();
    
    // ObjectMapper for parsing JSON responses
    private final ObjectMapper objectMapper = new ObjectMapper();

    public List<WeatherAlert> getActiveAlerts(double latitude, double longitude) {
        
        // Construct the URL for the NWS API request
        String url = "https://api.weather.gov/alerts/active?point="+ latitude + "," + longitude;        
        
        //list to hold the weather alerts retrieved from the NWS API
        List<WeatherAlert> alerts = new ArrayList<>();

        try {
            //send a GET request to the NWS API and retrieve the response as a String
            String response = restTemplate.getForObject(url, String.class);

            // Check if the response is null or empty
            if (response == null || response.isEmpty()) {
                throw new RuntimeException("NWS returned an empty response");
            }

            //converts json response into a tree that can be searched
            JsonNode root = objectMapper.readTree(response);

            //NWS repsonse stores individual alerts
            JsonNode features = root.get("features");

            //makes sure features field exists and is an array
            if (features != null && features.isArray()) {
                for(JsonNode feature : features) {

                    JsonNode properties = feature.get("properties");

                    if (properties == null) {
                        continue;
                    }
                    
                    //create weatheralert object to store nws information
                    WeatherAlert alert = new WeatherAlert();

                    alert.setId(getText(feature, "id"));
                    alert.setSenderName(getText(properties, "senderName"));
                    alert.setEvent(getText(properties, "event"));
                    alert.setSeverity(getText(properties, "severity"));
                    alert.setUrgency(getText(properties, "urgency"));
                    alert.setCertainty(getText(properties, "certainty"));
                    alert.setArea(getText(properties, "areaDesc"));
                    alert.setHeadline(getText(properties, "headline"));
                    alert.setDescription(getText(properties, "description"));
                    alert.setInstruction(getText(properties, "instruction"));
                    alert.setEffective(getText(properties, "effective"));
                    alert.setExpires(getText(properties, "expires"));

                    alerts.add(alert);
                }
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to retrieve weather alerts from NWS", e);
        }

        return alerts;
    }

    // Safely gets a text value from a JSON field.
    // Returns null if the field does not exist or has a null value.
    private String getText(JsonNode node, String field) {
        JsonNode value = node.get(field);

        if (value == null || value.isNull()) {
            return null;
        }

        return value.asText();
    }
}