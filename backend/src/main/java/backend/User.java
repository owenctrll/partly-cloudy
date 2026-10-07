package backend;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public class User {

    private final UUID id;
    private String username;
    private String email;
    private String passwordHash; // never store plain text passwords
    private final LocalDateTime createdAt;
    private List<Location> savedLocations;

    // Constructor for creating a brand new user 
    public User(String username, String email, String passwordHash) {
        this.id = UUID.randomUUID();
        this.username = validateUsername(username);
        this.email = validateEmail(email);
        this.passwordHash = passwordHash;
        this.createdAt = LocalDateTime.now();
        this.savedLocations = new ArrayList<>();
    }

    // Constructor for reconstructing a user from the database
    public User(UUID id, String username, String email, String passwordHash,
                LocalDateTime createdAt, List<Location> savedLocations) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.passwordHash = passwordHash;
        this.createdAt = createdAt;
        this.savedLocations = savedLocations != null ? savedLocations : new ArrayList<>();
    }

    // Getters

    public UUID getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public List<Location> getSavedLocations() {
        return savedLocations;
    }

    // --- Setters (with light validation) ---

    public void setUsername(String username) {
        this.username = validateUsername(username);
    }

    public void setEmail(String email) {
        this.email = validateEmail(email);
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    // Location management

    public void addLocation(Location location) {
        if (location == null) {
            throw new IllegalArgumentException("Location cannot be null");
        }
        savedLocations.add(location);
    }

    public void removeLocation(Location location) {
        savedLocations.remove(location);
    }

    // Validation helpers 

    private String validateUsername(String username) {
        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException("Username cannot be empty");
        }
        return username.trim();
    }

    private String validateEmail(String email) {
        if (email == null || !email.matches("^[\\w.+-]+@[\\w-]+\\.[a-zA-Z]{2,}$")) {
            throw new IllegalArgumentException("Invalid email format");
        }
        return email.trim().toLowerCase();
    }

    // equals/hashCode based on id (identity in DB terms)
    //

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof User)) return false;
        User user = (User) o;
        return id.equals(user.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }

    @Override
    public String toString() {
        return "User{" +
                "id=" + id +
                ", username='" + username + '\'' +
                ", email='" + email + '\'' +
                ", createdAt=" + createdAt +
                ", savedLocations=" + savedLocations.size() +
                '}';
    }
}
