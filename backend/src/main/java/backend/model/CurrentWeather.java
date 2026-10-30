package backend.model;

public class CurrentWeather {

    // Temperature in degrees Celsius
    private Double temperature;

    // Relative humidity as a percentage
    private Double humidity;

    // Chance of precipitation as a percentage
    private Double precipitationChance;

    // Wind speed in kilometers per hour
    private Double windSpeed;

    // Wind direction in degrees
    private Double windDirection;

    // Short description of the current conditions
    private String description;

    // Time the observation was recorded
    private String observationTime;

    // Atmospheric pressure in hPa
    private Double pressure;

    // Dew point temperature in degrees Celsius
    private Double dewPoint;

    // UV index value
    private Double uvIndex;

    public CurrentWeather() {
    }

    public Double getTemperature() {
        return temperature;
    }

    public void setTemperature(Double temperature) {
        this.temperature = temperature;
    }

    public Double getHumidity() {
        return humidity;
    }

    public void setHumidity(Double humidity) {
        this.humidity = humidity;
    }

    public Double getWindSpeed() {
        return windSpeed;
    }

    public void setWindSpeed(Double windSpeed) {
        this.windSpeed = windSpeed;
    }

    public Double getWindDirection() {
        return windDirection;
    }

    public void setWindDirection(Double windDirection) {
        this.windDirection = windDirection;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getObservationTime() {
        return observationTime;
    }

    public void setObservationTime(String observationTime) {
        this.observationTime = observationTime;
    }

    public Double getPressure() {
        return pressure;
    }

    public void setPressure(Double pressure) {
        this.pressure = pressure;
    }

    public Double getDewPoint() {
        return dewPoint;
    }

    public void setDewPoint(Double dewPoint) {
        this.dewPoint = dewPoint;
    }
    public Double getUvIndex() {
        return uvIndex;
    }

    public void setUvIndex(Double uvIndex) {
        this.uvIndex = uvIndex;
    }
    public Double getPrecipitationChance() {
        return precipitationChance;
    }

    public void setPrecipitationChance(Double precipitationChance) {
        this.precipitationChance = precipitationChance;
    }
}