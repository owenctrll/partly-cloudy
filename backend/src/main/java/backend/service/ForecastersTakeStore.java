package backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.FirestoreOptions;

import backend.model.GeminiSummary;

/**
 * Keeps the latest Forecaster's Take for each NWS office in Firestore
 * (collection "forecastersTakes", one document per office code). It
 * survives Cloud Run restarts and is shared by every instance, so a
 * discussion is summarized once, not once per server.
 *
 * Firestore is only a cache here: if it fails, the error is logged and the
 * caller carries on as if nothing was stored.
 */
@Component
public class ForecastersTakeStore {

    private static final Logger log = LoggerFactory.getLogger(ForecastersTakeStore.class);
    private static final String COLLECTION = "forecastersTakes";

    private final Firestore firestore;

    public ForecastersTakeStore() {
        this(FirestoreOptions.getDefaultInstance().getService());
    }

    ForecastersTakeStore(Firestore firestore) {
        this.firestore = firestore;
    }

    /** The stored take for this office, or null if there is none or Firestore failed. */
    public GeminiSummary load(String office) {
        try {
            DocumentSnapshot doc = firestore.collection(COLLECTION).document(office).get().get();
            return doc.exists() ? doc.toObject(GeminiSummary.class) : null;
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            log.warn("Could not read the stored Forecaster's Take for {}", office, e);
            return null;
        }
    }

    /** Replaces the stored take for the summary's office. */
    public void save(GeminiSummary summary) {
        try {
            firestore.collection(COLLECTION).document(summary.getOfficeId()).set(summary).get();
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            log.warn("Could not store the Forecaster's Take for {}", summary.getOfficeId(), e);
        }
    }
}
