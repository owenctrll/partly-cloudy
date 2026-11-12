/**
 * LocationIQResult.java part of the LocationIQ API integration.
 *
 * One location search result: display name, city, two-letter state code,
 * LocationIQ place ID, latitude, and longitude. Only built by
 * LocationIQService and serialized to JSON, so it's read-only.
 */
package backend.model;

public class LocationIQResult {
    private final String displayName;
    private final String city;
    private final String state;
    private final String placeId;
    private final double latitude;
    private final double longitude;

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

    public String getCity() {
        return city;
    }

    public String getState() {
        return state;
    }

    public String getPlaceId() {
        return placeId;
    }

    public double getLatitude() {
        return latitude;
    }

    public double getLongitude() {
        return longitude;
    }
}
