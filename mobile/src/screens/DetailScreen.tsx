import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { Chevron } from '../components/Chevron';
import { AlertDetailCard } from '../components/AlertDetailCard';
import { AlsoActiveAlerts } from '../components/AlsoActiveAlerts';
import { ForecastersTakeCard } from '../components/ForecastersTakeCard';
import { Star } from '../components/Star';
import { DailyForecastList } from '../components/DailyForecastList';
import { HourlyGraph } from '../components/HourlyGraph';
import { PastAlertsList } from '../components/PastAlertsList';
import { WeatherDetailsCard } from '../components/WeatherDetailsCard';
import { SkyCard, skyText } from '../components/SkyCard';
import { WeatherIcon } from '../components/WeatherIcon';
import { SkyTintProvider, useClaimScreenTint, useTheme, useThemedStyles } from '../theme/ThemeContext';
import { SkyBackdrop } from '../components/SkyBackdrop';
import { alertLevel } from '../utils/alertLevel';
import { describeWhen, hasTime } from '../utils/alertTime';
import { tintForCondition } from '../utils/skyTint';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { fetchActiveAlerts, fetchAlertHistory, fetchWeather } from '../services/weather';
import { fetchForecastersTake } from '../services/forecastersTake';
import { confirmDeleteLocation } from '../utils/confirmDeleteLocation';
import { useAutoRefresh } from '../utils/useAutoRefresh';
import { useLocations } from '../locations/LocationsContext';
import { useNotificationSettings } from '../settings/NotificationSettingsContext';
import type { AlertHistoryEntry, ForecastersTake, LocationWeather, WeatherAlert } from '../types';

// Reached from the dashboard via React Navigation. The active alert and
// weather (current conditions, hourly and 7-day forecasts) are the live ones
// the dashboard passes in; if the dashboard didn't have weather yet, it's
// fetched here. Both refresh on their own every few minutes while this screen
// is open. Alert history is the past ~7 days from NWS (all it keeps),
// fetched here. Current conditions sit on a sky card that matches the
// weather; the forecasts use the same animated icons.

type Props = NativeStackScreenProps<RootStackParamList, 'LocationDetail'>;

// fetchedAt is the station's observation time, not when the app fetched it.
const formatObservedAgo = (iso: string) => {
    const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return 'Observed just now';
    if (minutes < 60) return `Observed ${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    return `Observed ${hours} hr${hours === 1 ? '' : 's'} ago`;
};

export function DetailScreen({ navigation, route }: Props) {
    const { location, isCurrentLocation, endedAlert } = route.params;
    const { remove: removeLocation } = useLocations();
    const { isFavorite, toggleFavorite } = useNotificationSettings();
    const favorite = isFavorite(location.id);
    const [forecastView, setForecastView] = useState<'hourly' | 'daily'>('hourly');
    const [weather, setWeather] = useState<LocationWeather | undefined>(route.params.weather);
    const [weatherStatus, setWeatherStatus] = useState<'loading' | 'ready' | 'failed'>(
        route.params.weather ? 'ready' : 'loading',
    );

    useEffect(() => {
        if (route.params.weather) return;
        let cancelled = false;
        fetchWeather(location)
            .then(result => {
                if (cancelled) return;
                setWeather(result);
                setWeatherStatus('ready');
            })
            .catch(error => {
                console.warn(error);
                if (!cancelled) setWeatherStatus('failed');
            });
        return () => { cancelled = true; };
    }, [location, route.params.weather]);

    const retryWeather = () => {
        setWeatherStatus('loading');
        fetchWeather(location)
            .then(result => {
                setWeather(result);
                setWeatherStatus('ready');
            })
            .catch(error => {
                console.warn(error);
                setWeatherStatus('failed');
            });
    };

    // The alert passed in shows right away. Then every active alert loads, so a
    // storm arriving now isn't hidden behind a longer watch.
    const [alerts, setAlerts] = useState<WeatherAlert[]>(route.params.alert ? [route.params.alert] : []);
    const [alertsFailed, setAlertsFailed] = useState(false);
    useEffect(() => {
        let cancelled = false;
        fetchActiveAlerts(location)
            .then(result => {
                if (cancelled) return;
                setAlerts(result);
                setAlertsFailed(false);
            })
            .catch(error => {
                console.warn(error);
                if (!cancelled) setAlertsFailed(true);
            });
        return () => { cancelled = true; };
    }, [location]);
    const [alert, ...otherAlerts] = alerts;

    // Opened from a notification whose alert is over. Said plainly, so the
    // screen doesn't look like the notification was a mistake. Hidden if the
    // same kind of alert turns out to be active (NWS reissued it).
    const showEnded = endedAlert !== undefined
        && !alerts.some(active => endedAlert.event !== undefined && active.headline === endedAlert.event);
    const endedWhen = endedAlert?.ends && hasTime(endedAlert.ends) ? describeWhen(endedAlert.ends) : undefined;
    const endedMessage = [
        // "at 9:45 AM", "yesterday at 9:45 AM", "Nov 12 at 9:45 AM"
        endedWhen ? `It ended ${/^\d/.test(endedWhen) ? 'at ' : ''}${endedWhen.replace(/,? (\d{1,2}:\d{2})/, ' at $1')}.` : '',
        alertsFailed ? '' : alert ? `Other alerts for ${location.city} are below.` : `No alerts are in effect for ${location.city} right now.`,
    ].filter(Boolean).join(' ');

    const [alertsRetrying, setAlertsRetrying] = useState(false);
    const retryAlerts = () => {
        setAlertsRetrying(true);
        fetchActiveAlerts(location)
            .then(result => {
                setAlerts(result);
                setAlertsFailed(false);
            })
            .catch(error => {
                console.warn(error);
                setAlertsFailed(true);
            })
            .finally(() => setAlertsRetrying(false));
    };

    // Shown only once it loads; if it can't load, the card is left out.
    const [take, setTake] = useState<ForecastersTake | undefined>();
    useEffect(() => {
        let cancelled = false;
        setTake(undefined);
        fetchForecastersTake(location)
            .then(result => {
                if (!cancelled) setTake(result);
            })
            .catch(console.warn);
        return () => { cancelled = true; };
    }, [location]);

    const [history, setHistory] = useState<AlertHistoryEntry[]>([]);
    const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

    useEffect(() => {
        let cancelled = false;
        fetchAlertHistory(location)
            .then(result => {
                if (cancelled) return;
                setHistory(result);
                setHistoryStatus('ready');
            })
            .catch(error => {
                console.warn(error);
                if (!cancelled) setHistoryStatus('failed');
            });
        return () => { cancelled = true; };
    }, [location]);

    const retryHistory = () => {
        setHistoryStatus('loading');
        fetchAlertHistory(location)
            .then(result => {
                setHistory(result);
                setHistoryStatus('ready');
            })
            .catch(error => {
                console.warn(error);
                setHistoryStatus('failed');
            });
    };

    // A failed refresh keeps what's showing: the weather stays, and the alerts
    // say they couldn't be checked.
    useAutoRefresh(() => {
        fetchWeather(location)
            .then(result => {
                setWeather(result);
                setWeatherStatus('ready');
            })
            .catch(console.warn);
        fetchActiveAlerts(location)
            .then(result => {
                setAlerts(result);
                setAlertsFailed(false);
            })
            .catch(error => {
                console.warn(error);
                setAlertsFailed(true);
            });
        // Picks up a new discussion; a failed refresh keeps the take showing.
        fetchForecastersTake(location).then(setTake).catch(console.warn);
        // History doesn't change minute to minute, so it's only fetched again
        // if it never loaded.
        if (historyStatus === 'failed') retryHistory();
    });

    let historyMessage = '';
    if (historyStatus === 'loading') historyMessage = 'Loading alert history…';
    else if (historyStatus === 'failed') historyMessage = 'Couldn’t load alert history.';
    else if (history.length === 0) historyMessage = 'No alerts in the past 7 days.';

    const snapshot = weather?.snapshot;
    // Today's high and low; an evening "Tonight" card has only the low.
    const today = weather?.daily[0];
    const todayRange = [
        today?.highF !== undefined ? `H ${today.highF}°` : '',
        today?.lowF !== undefined ? `L ${today.lowF}°` : '',
    ].filter(Boolean).join(' · ');
    const weatherMessage = weatherStatus === 'loading' ? 'Loading weather…' : 'Weather unavailable';

    // The screen takes its tint from this location's sky (neutral until the
    // weather loads), and so does everything on it.
    // The current location can come back without a state; don't leave a
    // trailing comma.
    const placeName = location.state ? `${location.city}, ${location.state}` : location.city;
    const tint = tintForCondition(snapshot?.condition);
    useClaimScreenTint(tint);
    const { colors } = useTheme(tint);
    const styles = useThemedStyles(makeStyles, tint);

    // Each part of the screen loads on its own, so each one that fails gets
    // its own retry instead of waiting minutes for the next auto refresh.
    const tryAgainButton = (onPress: () => void, accessibilityLabel: string, busy = false) => (
        <Pressable
            onPress={onPress}
            disabled={busy}
            style={({ pressed }) => [styles.retryButton, (pressed || busy) && styles.deleteButtonPressed]}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled: busy, busy }}
        >
            <Text style={styles.retryText}>{busy ? 'Checking…' : 'Try again'}</Text>
        </Pressable>
    );

    return (
        <SkyTintProvider tint={tint}>
        <View style={styles.screen}>
        <SkyBackdrop />
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.headerRow}>
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton} hitSlop={4} accessibilityRole="button" accessibilityLabel="Back to dashboard">
                    <Chevron direction="left" color={colors.text} />
                </Pressable>
                {!isCurrentLocation && (
                    <Pressable
                        onPress={() => toggleFavorite(location.id)}
                        style={({ pressed }) => [styles.backButton, pressed && styles.deleteButtonPressed]}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityState={{ selected: favorite }}
                        accessibilityLabel={favorite ? `Remove ${location.city} from favorites` : `Add ${location.city} to favorites`}
                    >
                        <Star filled={favorite} color={favorite ? colors.accent : colors.text} size={20} />
                    </Pressable>
                )}
            </View>

            {snapshot ? (
                <SkyCard condition={snapshot.condition}>
                    <View style={styles.skyContent}>
                        <View style={styles.skyHeader}>
                            <Text style={styles.skyCity}>{placeName}</Text>
                            <Text style={styles.skyCaption}>{formatObservedAgo(snapshot.fetchedAt)}</Text>
                        </View>
                        <View style={styles.skyRow}>
                            <WeatherIcon condition={snapshot.condition} size={96} onSky />
                            <View style={styles.skyTextGroup}>
                                <Text style={styles.skyTemp}>{snapshot.temperatureF}°</Text>
                                <Text style={styles.skyForecast}>{snapshot.shortForecast}</Text>
                                {todayRange !== '' && <Text style={styles.skyCaption}>{todayRange}</Text>}
                            </View>
                        </View>
                    </View>
                </SkyCard>
            ) : (
                <>
                    <Text style={styles.cityTitle}>{placeName}</Text>
                    <View style={styles.heroCard}>
                        <View style={styles.heroTopRow}>
                            <Text style={styles.tempText}>--</Text>
                            <Text style={styles.heroForecastText}>{weatherMessage}</Text>
                        </View>
                        {weatherStatus === 'failed' && tryAgainButton(retryWeather, 'Try loading the weather again')}
                    </View>
                </>
            )}

            {showEnded && (
                <View style={styles.endedCard} accessible>
                    <Text style={styles.endedTitle}>
                        {endedAlert?.event ? `${endedAlert.event} has ended` : 'This alert has ended'}
                    </Text>
                    {endedMessage !== '' && <Text style={styles.endedText}>{endedMessage}</Text>}
                </View>
            )}

            {/* The alert comes first: it's what this app is for. */}
            {alert && (
                <AlertDetailCard
                    alert={alert}
                    place={location.city}
                    alsoActive={<AlsoActiveAlerts alerts={otherAlerts} place={location.city} />}
                />
            )}
            {/* Never let a failed check read as "no alerts". */}
            {alertsFailed && (
                <View style={styles.retryRow}>
                    <Text style={styles.retryMessage} accessibilityRole="alert">
                        {alert ? 'Couldn’t check for other alerts.' : 'Couldn’t check for active alerts.'}
                    </Text>
                    {tryAgainButton(retryAlerts, 'Check for alerts again', alertsRetrying)}
                </View>
            )}

            {/* High on the screen but folded, so it doesn't push the rest down. */}
            {take && (
                <ForecastersTakeCard
                    take={take}
                    warningActive={alert !== undefined && alertLevel(alert.headline) === 'act'}
                />
            )}

            {snapshot && weather && weather.stats.length > 0 && (
                <WeatherDetailsCard snapshot={snapshot} stats={weather.stats} />
            )}

            <View style={styles.forecastSection}>
                <View style={styles.forecastHeaderRow}>
                    <Text style={styles.sectionLabel}>Forecast</Text>
                    {/* Hourly or the week, one at a time, so the screen stays a
                        steady length. */}
                    <View style={styles.tabToggle} accessibilityRole="tablist">
                        {([['hourly', 'Hourly'], ['daily', '7-Day']] as const).map(([view, label]) => (
                            <Pressable
                                key={view}
                                onPress={() => setForecastView(view)}
                                style={[styles.tabButton, forecastView === view && styles.tabButtonActive]}
                                hitSlop={{ top: 4, bottom: 4 }}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: forecastView === view }}
                            >
                                <Text style={[styles.tabButtonText, forecastView === view && styles.tabButtonTextActive]}>{label}</Text>
                            </Pressable>
                        ))}
                    </View>
                </View>

                {!weather ? (
                    <Text style={styles.mutedSmall}>{weatherMessage}</Text>
                ) : forecastView === 'hourly' ? (
                    <HourlyGraph hours={weather.hourly} />
                ) : (
                    <DailyForecastList days={weather.daily} alert={alert} />
                )}
            </View>

            <View style={styles.historySection}>
                <View style={styles.historyHeader}>
                    <Text style={styles.sectionLabel} accessibilityRole="header">Past alerts</Text>
                    <Text style={styles.mutedSmall}>Last 7 days</Text>
                </View>
                {historyStatus === 'failed' ? (
                    <View style={styles.retryRow}>
                        <Text style={styles.retryMessage}>{historyMessage}</Text>
                        {tryAgainButton(retryHistory, 'Try loading past alerts again')}
                    </View>
                ) : historyMessage !== '' && <Text style={styles.mutedSmall}>{historyMessage}</Text>}
                {history.length > 0 && <PastAlertsList history={history} />}
            </View>

            {!isCurrentLocation && (
                <Pressable
                    onPress={() =>
                        confirmDeleteLocation(location, () => {
                            removeLocation(location.id);
                            navigation.popTo('Dashboard');
                        })
                    }
                    style={({ pressed }) => [styles.deleteButton, pressed && styles.deleteButtonPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${location.city}, ${location.state}`}
                >
                    <Text style={styles.deleteButtonText}>Remove location</Text>
                </Pressable>
            )}
        </ScrollView>
        </View>
        </SkyTintProvider>
    );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: { flex: 1 },
    content: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between' },
    backButton: {
        width: 36, height: 36, borderRadius: radius.pill,
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
        alignItems: 'center', justifyContent: 'center',
    },
    cityTitle: { ...typography.h1, color: colors.text },
    heroCard: {
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
        borderRadius: radius.md, padding: spacing.lg, gap: spacing.md,
    },
    heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    tempText: { ...typography.display, color: colors.text },
    // SkyCard keeps its glow and details placed for an icon at the bottom
    // left with this padding; move both together.
    skyContent: { padding: spacing.md, gap: spacing.sm },
    skyHeader: { gap: 2 },
    skyCity: { ...typography.h1, ...skyText },
    skyCaption: { ...typography.caption, ...skyText, opacity: 0.85 },
    skyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    skyTextGroup: { flex: 1, gap: 2 },
    skyTemp: { ...typography.display, ...skyText },
    skyForecast: { ...typography.body, fontFamily: fonts.semiBold, ...skyText },
    heroForecastText: { ...typography.body, color: colors.textMuted, maxWidth: 160, textAlign: 'right', paddingTop: 8 },
    // Two columns flush with both edges; the 3% left between them is about
    // the same as the row gap.
    forecastSection: { gap: spacing.sm },
    forecastHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sectionLabel: { ...typography.heading, color: colors.accentLarge },
    tabToggle: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 3, gap: 2 },
    tabButton: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.pill },
    tabButtonActive: { backgroundColor: colors.surface },
    tabButtonText: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.textMuted },
    tabButtonTextActive: { color: colors.text },
    mutedSmall: { ...typography.caption, color: colors.textMuted },
    // Wide enough for "Tonight", the longest label.
    // Same size for both, so neither reads as the "main" number; the arrows
    // say which is which.
    historySection: { gap: spacing.sm },
    historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    deleteButton: {
        borderWidth: 1, borderColor: colors.severity.extreme, borderRadius: radius.md,
        paddingVertical: spacing.sm + 4, alignItems: 'center',
    },
    deleteButtonPressed: { opacity: 0.7 },
    // The message wraps beside the button rather than pushing it off screen.
    retryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    retryMessage: { ...typography.bodySmall, color: colors.textMuted, flex: 1 },
    retryButton: {
        minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start',
        paddingHorizontal: spacing.md, borderRadius: radius.md,
        borderWidth: 1.5, borderColor: colors.text,
    },
    retryText: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.text },
    endedCard: {
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
        borderRadius: radius.md, padding: spacing.md, gap: spacing.xs,
    },
    endedTitle: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
    endedText: { ...typography.bodySmall, color: colors.textMuted },
    deleteButtonText: { ...typography.body, fontFamily: fonts.semiBold, color: colors.severity.extreme },
});