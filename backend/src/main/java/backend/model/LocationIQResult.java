/**
 * LocationResult.java part of the LocationIQ API integration.
 * 
 * This class represents a location result with a display name, latitude, and longitude.
 * It provides constructors, getters, and setters for the fields.
 */
package backend.model;

public class LocationIQResult {
    private String displayName;
    private double latitude;
    private double longitude;

    public LocationIQResult() {}

    public LocationIQResult(
            String displayName, double latitude, double longitude) {
            this.displayName = displayName;
            this.latitude = latitude;
            this.longitude = longitude;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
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