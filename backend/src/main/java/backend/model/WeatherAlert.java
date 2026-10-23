package backend.model;

public class WeatherAlert {

    private String event;
    private String severity;
    private String urgency;
    private String certainty;
    private String area;
    private String headline;
    private String description;
    private String instruction;
    private String effective;
    private String expires;
    private String id;
    private String senderName;
    // When the hazard ends (NWS "ends"); can be null, then use expires.
    private String ends;
    // NWS messageType: "Alert", "Update", or "Cancel".
    private String messageType;
    // When NWS sent this message; for a Cancel, when it was cancelled.
    private String sent;

    // Getters and setters
    public WeatherAlert() {
    }

    /*public WeatherAlert(
            String event,
            String severity,
            String urgency,
            String certainty,
            String area,
            String headline,
            String description,
            String instruction,
            String effective,
            String expires,
            String id,
            String senderName) {

        this.event = event;
        this.severity = severity;
        this.urgency = urgency;
        this.certainty = certainty;
        this.area = area;
        this.headline = headline;
        this.description = description;
        this.instruction = instruction;
        this.effective = effective;
        this.expires = expires;
        this.id = id;
        this.senderName = senderName;
    }*/

    public String getEvent() {
        return event;
    }

    public void setEvent(String event) {
        this.event = event;
    }

    public String getSeverity() {
        return severity;
    }

    public void setSeverity(String severity) {
        this.severity = severity;
    }

    public String getUrgency() {
        return urgency;
    }

    public void setUrgency(String urgency) {
        this.urgency = urgency;
    }

    public String getCertainty() {
        return certainty;
    }

    public void setCertainty(String certainty) {
        this.certainty = certainty;
    }

    public String getArea() {
        return area;
    }

    public void setArea(String area) {
        this.area = area;
    }

    public String getHeadline() {
        return headline;
    }

    public void setHeadline(String headline) {
        this.headline = headline;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getInstruction() {
        return instruction;
    }

    public void setInstruction(String instruction) {
        this.instruction = instruction;
    }

    public String getEffective() {
        return effective;
    }

    public void setEffective(String effective) {
        this.effective = effective;
    }

    public String getExpires() {
        return expires;
    }

    public void setExpires(String expires) {
        this.expires = expires;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getSenderName() {
        return senderName;
    }

    public void setSenderName(String senderName) {
        this.senderName = senderName;
    }

    public String getEnds() {
        return ends;
    }

    public void setEnds(String ends) {
        this.ends = ends;
    }

    public String getMessageType() {
        return messageType;
    }

    public void setMessageType(String messageType) {
        this.messageType = messageType;
    }

    public String getSent() {
        return sent;
    }

    public void setSent(String sent) {
        this.sent = sent;
    }
}