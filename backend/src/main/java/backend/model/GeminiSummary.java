package backend.model;

import java.util.List;

/**
 * The Forecaster's Take: a plain-language summary of one NWS forecast
 * office's Area Forecast Discussion. The fields match the mobile app's
 * ForecastersTake type. The summary covers the whole office area, so every
 * city under the same office gets the same one.
 */
public class GeminiSummary {

    // One sentence: the most important thing the forecasters are saying.
    private String headline;
    // "high", "medium" or "low": how sure the forecasters are about the main story.
    private String confidence;
    // Why they are that sure, e.g. "Models agree on the timing of the front."
    private String confidenceReason;
    // 2 to 4 short points, in time order.
    private List<String> keyPoints;
    // The biggest uncertainty; empty when the discussion doesn't name one.
    private String whatCouldChange;
    // Display name of the forecast office, e.g. "Norman, OK".
    private String office;
    // NWS office code, e.g. "OUN".
    private String officeId;
    // When NWS issued the discussion this summary was made from (ISO 8601).
    private String issuedAt;
    // NWS product ID of that discussion. A new ID means a new discussion.
    private String sourceProductId;

    public String getHeadline() {
        return headline;
    }

    public void setHeadline(String headline) {
        this.headline = headline;
    }

    public String getConfidence() {
        return confidence;
    }

    public void setConfidence(String confidence) {
        this.confidence = confidence;
    }

    public String getConfidenceReason() {
        return confidenceReason;
    }

    public void setConfidenceReason(String confidenceReason) {
        this.confidenceReason = confidenceReason;
    }

    public List<String> getKeyPoints() {
        return keyPoints;
    }

    public void setKeyPoints(List<String> keyPoints) {
        this.keyPoints = keyPoints;
    }

    public String getWhatCouldChange() {
        return whatCouldChange;
    }

    public void setWhatCouldChange(String whatCouldChange) {
        this.whatCouldChange = whatCouldChange;
    }

    public String getOffice() {
        return office;
    }

    public void setOffice(String office) {
        this.office = office;
    }

    public String getOfficeId() {
        return officeId;
    }

    public void setOfficeId(String officeId) {
        this.officeId = officeId;
    }

    public String getIssuedAt() {
        return issuedAt;
    }

    public void setIssuedAt(String issuedAt) {
        this.issuedAt = issuedAt;
    }

    public String getSourceProductId() {
        return sourceProductId;
    }

    public void setSourceProductId(String sourceProductId) {
        this.sourceProductId = sourceProductId;
    }
}
