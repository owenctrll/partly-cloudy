package backend;

import java.util.Objects;
import java.util.UUID;

/*
Represents a location class to be saved by a user
and stores the location information received from Google Places that can be used to make weather requests to the NWS API.
*/

/*
to do:
implement the validateName() method and the setters,  location equality based off id, and toString to print location 
information as human readable string.
*/

public class Location {
    private final UUID id; 
    private String name;
    private String placeId;
    private double latitude;
    private double longitude;

// Constructor for creating a new location 
public Location (String name, String placeId, double latitude, double longitude) {
    this.id = UUID.randomUUID();
    this.name = validateName(name);
    this.placeId = placeId;
    this.latitude = latitude;
    this.longitude = longitude;
}

// Constructor for reconstructing a location from Firebase
public Location(UUID id, String name, String placeId, double latitude, double longitude){
    this.id = id;
    this.name = name;
    this.placeId = placeId;
    this.latitude = latitude;
    this.longitude = longitude;
}


// Getters
public UUID getId(){
    return id;
}

public String getName(){
    return name;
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
public void setName(String name){
    this.name = validateName(name);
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
public boolean equals(Object o){
    if(this == o) return true;
    if(!(o instanceof Location)) return false;

    Location location = (Location) o;
    return id.equals(location.id);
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
            ", name='" + name + '\'' +
            ", placeId='" + placeId + '\'' +
            ", latitude=" + latitude +
            ", longitude=" + longitude +
            '}';
}
}