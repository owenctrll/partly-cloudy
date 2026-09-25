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
    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    public List<WeatherAlert> getActiveAlerts(double latitude, double longitude) {

        String url = "https://api.weather.gov/alerts/active?point="+ latitude + "," + longitude;        
        
        String response = restTemplate.getForObject(url, String.class);

        List<WeatherAlert> alerts = new ArrayList<>();

        try {
            JsonNode root = objectMapper.readTree(response);

            JsonNode features = root.get("features");

            if (features != null && features.isArray()) {
                for(JsonNode feature : features) {

                    JsonNode properties = feature.get("properties");

                    if (properties == null) {
                        continue;
                    }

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
            e.printStackTrace();
        }

        return alerts;
    }

    private String getText(JsonNode node, String field) {
        JsonNode value = node.get(field);

        if (value == null || value.isNull()) {
            return null;
        }

        return value.asText();
    }
}