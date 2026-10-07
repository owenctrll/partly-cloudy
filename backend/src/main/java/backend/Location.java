package backend;

import java.util.Objects;

/*
Represents a location class to be saved by a user
and stores the location information received from Google Places that can be used to make weather requests to the NWS API.
*/



public class Location {
    private String id; 
    private String cityName;
    private String stateName;
    private String placeId;
    private double latitude;
    private double longitude;

// Constructor for creating a new location 
public Location (String cityName, String stateName, String placeId, double latitude, double longitude) {
    this.cityName = validateName(cityName);
    this.stateName = validateName(stateName);
    this.placeId = placeId;
    this.latitude = latitude;
    this.longitude = longitude;
}

// Constructor for reconstructing a location from Firebase
public Location(String id, String cityName,String stateName, String placeId, double latitude, double longitude){
    this.id = id;
    this.cityName = validateName(cityName);
    this.stateName = validateName(stateName);
    this.placeId = placeId;
    this.latitude = latitude;
    this.longitude = longitude;
}


// Getters
public String getId(){
    return id;
}

public String getCityName(){
    return cityName;
}
public String getStateName(){
    return stateName;
}

public String getPlaceId(){
    return placeId;
}

public double getLatitude(){
    return latitude;
}

public double getLongitude(){
    return longitude;
}

// setters
public void setCityName(String cityName) {
    this.cityName = validateName(cityName);
}

public void setStateName(String stateName) {
    this.stateName = validateName(stateName);
}

public void setPlaceId(String placeId){
    this.placeId = placeId;
}

public void setLatitude(double latitude){
    this.latitude = latitude;
}

public void setLongitude(double longitude){
    this.longitude = longitude;
}

// validation, validateName() will prohibit invalid names (blank names) and remove whitespace.

private String validateName(String name){
    if(name == null || name.isBlank()) {
        throw new IllegalArgumentException("Location name cannot be empty!");
    }
    return name.trim();
}

// equality should be based off id, not anything else.
@Override
public boolean equals(Object o) {
    if (this == o) return true;
    if (!(o instanceof Location)) return false;

    Location location = (Location) o;

    return id != null && id.equals(location.id);
}
// the hash function should also be based off id, just like equality
@Override
public int hashCode() {
    return Objects.hash(id);
}
// toString will produce readable string for a locations information
@Override
public String toString() {
    return "Location{" +
            "id=" + id +
            ", cityName='" + cityName + '\'' +
            ", stateName='" + stateName + '\'' +
            ", placeId='" + placeId + '\'' +
            ", latitude=" + latitude +
            ", longitude=" + longitude +
            '}';
}
}