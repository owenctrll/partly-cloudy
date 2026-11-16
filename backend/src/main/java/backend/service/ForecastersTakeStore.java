package backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Map;

import com.google.cloud.firestore.DocumentReference;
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
 * It also counts Gemini requests per day (collection "geminiUsage", one
 * document per Pacific day), so the daily budget holds across restarts and
 * instances too.
 *
 * Firestore is only a helper here: if it fails, the error is logged and the
 * caller carries on as if nothing was stored.
 */
@Component
public class ForecastersTakeStore {

    private static final Logger log = LoggerFactory.getLogger(ForecastersTakeStore.class);
    private static final String COLLECTION = "forecastersTakes";
    private static final String USAGE_COLLECTION = "geminiUsage";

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

    /**
     * Counts one Gemini request for {@code day} (e.g. "2026-11-16") if fewer
     * than {@code limit} have been made. Returns whether it was counted, or
     * null if Firestore failed, so the caller can count it some other way.
     */
    public Boolean takeFromDailyBudget(String day, int limit) {
        DocumentReference usage = firestore.collection(USAGE_COLLECTION).document(day);
        try {
            // A transaction, so two instances can't both take the last request.
            return firestore.runTransaction(transaction -> {
                Long used = transaction.get(usage).get().getLong("requests");
                long count = used == null ? 0 : used;
                if (count >= limit) {
                    return false;
                }
                transaction.set(usage, Map.of("requests", count + 1));
                return true;
            }).get();
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            log.warn("Could not count a Gemini request for {} in Firestore", day, e);
            return null;
        }
    }
}
