/**
 * LocationResult.java part of the LocationIQ API integration.
 * 
 * This class represents a location result with a display name, city, two-letter state code,
 * LocationIQ place ID, latitude, and longitude.
 * It provides constructors, getters, and setters for the fields.
 */
package backend.model;

public class LocationIQResult {
    private String displayName;
    private String city;
    private String state;
    private String placeId;
    private double latitude;
    private double longitude;

    public LocationIQResult() {}

    public LocationIQResult(
            String displayName, String city, String state, String placeId,
            double latitude, double longitude) {
            this.displayName = displayName;
            this.city = city;
            this.state = state;
            this.placeId = placeId;
            this.latitude = latitude;
            this.longitude = longitude;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getPlaceId() {
        return placeId;
    }

    public void setPlaceId(String placeId) {
        this.placeId = placeId;
    }

    public double getLatitude() {
        return latitude;
    }

    public void setLatitude(double latitude) {
        this.latitude = latitude;
    }

    public double getLongitude() {
        return longitude;
    }

    public void setLongitude(double longitude) {
        this.longitude = longitude;
    }
}