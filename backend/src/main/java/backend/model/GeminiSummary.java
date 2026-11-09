package backend.model;

public class GeminiSummary {

    // city/state are the location the user asked about, for display only.
    // The summary itself covers the whole NWS forecast office area (office),
    // so every city under the same office gets the same summary.
    private String city;
    private String state;
    private String office;
    private String overview;
    private String today;
    private String upcoming;
    private String severeWeather;
    private String confidence;
    // Issuance time of the NWS discussion this summary was made from.
    private String lastUpdated;
    private String sourceProductId;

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

    public String getOffice() {
        return office;
    }

    public void setOffice(String office) {
        this.office = office;
    }

    public String getOverview() {
        return overview;
    }

    public void setOverview(String overview) {
        this.overview = overview;
    }

    public String getToday() {
        return today;
    }

    public void setToday(String today) {
        this.today = today;
    }

    public String getUpcoming() {
        return upcoming;
    }

    public void setUpcoming(String upcoming) {
        this.upcoming = upcoming;
    }

    public String getSevereWeather() {
        return severeWeather;
    }

    public void setSevereWeather(String severeWeather) {
        this.severeWeather = severeWeather;
    }

    public String getConfidence() {
        return confidence;
    }

    public void setConfidence(String confidence) {
        this.confidence = confidence;
    }

    public String getLastUpdated() {
        return lastUpdated;
    }

    public void setLastUpdated(String lastUpdated) {
        this.lastUpdated = lastUpdated;
    }

    public String getSourceProductId() {
        return sourceProductId;
    }

    public void setSourceProductId(String sourceProductId) {
        this.sourceProductId = sourceProductId;
    }
}
