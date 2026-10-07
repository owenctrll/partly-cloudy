package backend;

/*
 represents location information received from the frontend
 when creating a new saved location.
 */
public class LocationRequest {

    private String cityName;
    private String stateName;
    private String placeId;
    private double latitude;
    private double longitude;

    public LocationRequest() {
    }

    public String getCityName() {
        return cityName;
    }
    public String getStateName() {
        return stateName;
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

    public void setCityName(String cityName) {
        this.cityName = cityName;
    }

    public void setStateName(String stateName) {
        this.stateName = stateName;
    }


    public void setPlaceId(String placeId) {
        this.placeId = placeId;
    }

    public void setLatitude(double latitude) {
        this.latitude = latitude;
    }

    public void setLongitude(double longitude) {
        this.longitude = longitude;
    }
}