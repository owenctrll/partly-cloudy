package backend.model;

import java.util.List;

public class WeatherResponse {
    // Current weather conditions
    private CurrentWeather current;

    // ID of the nearest observation station
    private String stationId;

    // Distance to the nearest observation station in kilometers
    private Double stationDistanceKm;

    // Sunrise time in ISO 8601 format
    private String sunrise;

    // Sunset time in ISO 8601 format
    private String sunset;

    // UV index for the current day
    private Double uvIndex;

    // Hourly forecast for the next 24 hours
    private List<ForecastPeriod> hourlyForecast;

    // Daily forecast for the next 7 days
    private List<ForecastPeriod> dailyForecast;

    public WeatherResponse() {}

    // Getters and setters for all fields
    public CurrentWeather getCurrent() { return current; }
    public void setCurrent(CurrentWeather current) { this.current = current; }

    public String getStationId() { return stationId; }
    public void setStationId(String stationId) { this.stationId = stationId; }

    public Double getStationDistanceKm() { return stationDistanceKm; }
    public void setStationDistanceKm(Double stationDistanceKm) { this.stationDistanceKm = stationDistanceKm; }

    public String getSunrise() { return sunrise; }
    public void setSunrise(String sunrise) { this.sunrise = sunrise; }

    public String getSunset() { return sunset; }
    public void setSunset(String sunset) { this.sunset = sunset; }

    public Double getUvIndex() { return uvIndex; }
    public void setUvIndex(Double uvIndex) { this.uvIndex = uvIndex; }

    public List<ForecastPeriod> getHourlyForecast() { return hourlyForecast; }
    public void setHourlyForecast(List<ForecastPeriod> hourlyForecast) { this.hourlyForecast = hourlyForecast; }

    public List<ForecastPeriod> getDailyForecast() { return dailyForecast; }
    public void setDailyForecast(List<ForecastPeriod> dailyForecast) { this.dailyForecast = dailyForecast; }
}