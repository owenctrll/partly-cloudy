package backend.model;

public class ForecastPeriod {
    // Start time of the forecast period
    private String startTime;

    // End time of the forecast period
    private String endTime;

    // Name of the forecast period (e.g., "Tonight", "Monday")
    private String name;

    // Temperature in degrees Celsius
    private Double temperature;

    // Daily forecast only: the low, from the night after this day. For a
    // "Tonight" card (evening forecasts), this is set and temperature is null.
    private Double lowTemperature;

    // Unit of the temperature (e.g., "C" for Celsius, "F" for Fahrenheit)
    private String temperatureUnit;

    // Chance of precipitation as a percentage
    private Double precipitationChance;

    // Wind speed in kilometers per hour
    private Double windSpeed;

    // Wind direction in degrees
    private String windDirection;

    // Short description of the forecast conditions
    private String description;

    // Icon representing the forecast conditions
    private String icon;

    public ForecastPeriod() {}

    // Getters and setters for all fields
    public String getStartTime() { return startTime; }
    public void setStartTime(String startTime) { this.startTime = startTime; }

    public Double getLowTemperature() { return lowTemperature; }
    public void setLowTemperature(Double lowTemperature) { this.lowTemperature = lowTemperature; }

    public String getEndTime() { return endTime; }
    public void setEndTime(String endTime) { this.endTime = endTime; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public Double getTemperature() { return temperature; }
    public void setTemperature(Double temperature) { this.temperature = temperature; }

    public String getTemperatureUnit() { return temperatureUnit; }
    public void setTemperatureUnit(String temperatureUnit) { this.temperatureUnit = temperatureUnit; }

    public Double getPrecipitationChance() { return precipitationChance; }
    public void setPrecipitationChance(Double precipitationChance) { this.precipitationChance = precipitationChance; }

    public Double getWindSpeed() { return windSpeed; }
    public void setWindSpeed(Double windSpeed) { this.windSpeed = windSpeed; }

    public String getWindDirection() { return windDirection; }
    public void setWindDirection(String windDirection) { this.windDirection = windDirection; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }
}