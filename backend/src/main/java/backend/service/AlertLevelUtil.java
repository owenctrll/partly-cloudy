
package backend.service;

import java.util.regex.Pattern;

public class AlertLevelUtil {

    // patterns for identifying warnings, emergencies, and watches
    private static final Pattern ACTION_PATTERN =
            Pattern.compile("\\b(warning|emergency)\\b",
                    Pattern.CASE_INSENSITIVE);

    private static final Pattern WATCH_PATTERN =
            Pattern.compile("\\bwatch\\b",
                    Pattern.CASE_INSENSITIVE);

    // determines the alert level based on the nws event name
    public static String getAlertLevel(String event) {

        if (event == null) {
            return "aware";
        }

        // warnings and emergencies require immediate action
        if (ACTION_PATTERN.matcher(event).find()) {
            return "act";
        }

        // watches mean conditions could become dangerous
        if (WATCH_PATTERN.matcher(event).find()) {
            return "prepare";
        }

        // advisories, statements, and other alerts are be aware
        return "aware";
    }

    // converts alert levels to a number for comparing urgency
    private static int getLevelRank(String level) {

        if (level == null) {
            return 1;
        }

        return switch (level) {
            case "act" -> 0;
            case "prepare" -> 1;
            case "aware" -> 2;
            default -> 1;
        };
    }

    // checks whether an alert meets the users notification preference
    public static boolean shouldNotify(String event, String notifyFor) {

        String alertLevel = getAlertLevel(event);

        return getLevelRank(alertLevel)
                <= getLevelRank(notifyFor);
    }
}
