import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { Chevron } from '../components/Chevron';
import { Star } from '../components/Star';
import { StatIcon } from '../components/StatIcon';
import { SkyCard, skyText } from '../components/SkyCard';
import { WeatherIcon } from '../components/WeatherIcon';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { fetchAlertHistory, fetchWeather } from '../services/weather';
import { confirmDeleteLocation } from '../utils/confirmDeleteLocation';
import { useLocations } from '../locations/LocationsContext';
import { useDashboardSettings } from '../settings/DashboardSettingsContext';
import type { AlertHistoryEntry, LocationWeather } from '../types';

// Reached from the dashboard via React Navigation. The active alert and
// weather (current conditions, hourly and 7-day forecasts) are the live ones
// the dashboard passes in; if the dashboard didn't have weather yet, it's
// fetched here. Alert history is the past ~7 days from NWS (all it keeps),
// fetched here. Current conditions sit on a sky card that matches the
// weather; the forecasts use the same animated icons.

type Props = NativeStackScreenProps<RootStackParamList, 'LocationDetail'>;

const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// fetchedAt is the station's observation time, not when the app fetched it.
const formatObservedAgo = (iso: string) => {
    const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return 'Observed just now';
    if (minutes < 60) return `Observed ${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    return `Observed ${hours} hr${hours === 1 ? '' : 's'} ago`;
};

export function DetailScreen({ navigation, route }: Props) {
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const { location, alert, isCurrentLocation } = route.params;
    const { remove: removeLocation } = useLocations();
    const { isFavorite, toggleFavorite } = useDashboardSettings();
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

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.headerRow}>
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Back to dashboard">
                    <Chevron direction="left" color={colors.text} />
                </Pressable>
                {!isCurrentLocation && (
                    <Pressable
                        onPress={() => toggleFavorite(location.id)}
                        style={({ pressed }) => [styles.backButton, pressed && styles.deleteButtonPressed]}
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
                            <Text style={styles.skyCity}>{location.city}, {location.state}</Text>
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
                    <Text style={styles.cityTitle}>{location.city}, {location.state}</Text>
                    <View style={styles.heroCard}>
                        <View style={styles.heroTopRow}>
                            <Text style={styles.tempText}>--</Text>
                            <Text style={styles.heroForecastText}>{weatherMessage}</Text>
                        </View>
                    </View>
                </>
            )}

            {alert && (
                <View style={[styles.alertCard, { borderTopColor: colors.severity[alert.severity] }]}>
                    <View style={styles.alertEyebrowRow}>
                        <View style={[styles.dot, { backgroundColor: colors.severity[alert.severity] }]} />
                        <Text style={styles.eyebrow}>ACTIVE ALERT · {alert.severity.toUpperCase()}</Text>
                    </View>
                    <Text style={styles.alertHeadline}>{alert.headline}</Text>
                    {alert.sections.map((section, i) => (
                        <View key={i} style={styles.alertSection}>
                            {section.label && <Text style={styles.sectionLabel}>{section.label}</Text>}
                            {section.text && <Text style={styles.alertDescription}>{section.text}</Text>}
                            {section.items?.map((item, j) => (
                                <View key={j} style={styles.alertItemRow}>
                                    <Text style={styles.alertDescription}>•</Text>
                                    <Text style={[styles.alertDescription, styles.alertItemText]}>{item}</Text>
                                </View>
                            ))}
                        </View>
                    ))}
                    {alert.instruction && (
                        <View style={[styles.alertSection, styles.instructionBox]}>
                            <Text style={styles.sectionLabel}>WHAT TO DO</Text>
                            {/* Separate Texts, not one with "\n\n" — a blank line
                                leaves too big a gap between paragraphs. */}
                            {alert.instruction.split('\n\n').map((paragraph, i) => (
                                <Text key={i} style={[styles.alertDescription, i > 0 && styles.instructionParagraph]}>
                                    {paragraph}
                                </Text>
                            ))}
                        </View>
                    )}
                    <Text style={styles.mutedCaption}>Expires {formatTime(alert.expires)}</Text>
                </View>
            )}

            {weather && weather.stats.length > 0 && (
                <View style={styles.statsGrid}>
                    {weather.stats.map(stat => (
                        <View key={stat.label} style={styles.statChip}>
                            <StatIcon name={stat.icon} size={36} />
                            <View style={styles.statTextGroup}>
                                <Text style={styles.statLabel}>{stat.label.toUpperCase()}</Text>
                                <Text style={styles.statValue}>{stat.value}</Text>
                            </View>
                        </View>
                    ))}
                </View>
            )}

            <View style={styles.forecastSection}>
                <View style={styles.forecastHeaderRow}>
                    <Text style={styles.sectionLabel}>FORECAST</Text>
                    <View style={styles.tabToggle}>
                        <Pressable
                            onPress={() => setForecastView('hourly')}
                            style={[styles.tabButton, forecastView === 'hourly' && styles.tabButtonActive]}
                        >
                            <Text style={[styles.tabButtonText, forecastView === 'hourly' && styles.tabButtonTextActive]}>Hourly</Text>
                        </Pressable>
                        <Pressable
                            onPress={() => setForecastView('daily')}
                            style={[styles.tabButton, forecastView === 'daily' && styles.tabButtonActive]}
                        >
                            <Text style={[styles.tabButtonText, forecastView === 'daily' && styles.tabButtonTextActive]}>7-Day</Text>
                        </Pressable>
                    </View>
                </View>

                {!weather ? (
                    <Text style={styles.mutedSmall}>{weatherMessage}</Text>
                ) : forecastView === 'hourly' ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {weather.hourly.map((hour, i) => (
                            <View key={i} style={styles.hourCard}>
                                <Text style={styles.hourLabel}>{hour.label}</Text>
                                <WeatherIcon condition={hour.condition} size={36} />
                                <Text style={styles.hourTemp}>{hour.temperatureF}°</Text>
                                <Text style={styles.mutedSmall}>{hour.precipitationChance}%</Text>
                            </View>
                        ))}
                    </ScrollView>
                ) : (
                    <View>
                        {weather.daily.map((day, i) => (
                            <View key={i} style={styles.dayRow}>
                                <Text style={styles.dayLabel} numberOfLines={1}>{day.label}</Text>
                                <WeatherIcon condition={day.condition} size={32} />
                                <Text style={styles.mutedSmall}>{day.precipitationChance}%</Text>
                                {/* High and low in fixed columns so they line up down
                                    the list; an evening "Tonight" leaves the high blank. */}
                                <View
                                    style={styles.dayTemps}
                                    accessible
                                    accessibilityLabel={[
                                        day.highF !== undefined ? `High ${day.highF}°` : '',
                                        day.lowF !== undefined ? `Low ${day.lowF}°` : '',
                                    ].filter(Boolean).join(', ')}
                                >
                                    <Text style={[styles.dayTemp, styles.dayHigh]}>
                                        {day.highF !== undefined && <><Text style={styles.dayArrow}>↑</Text>{day.highF}°</>}
                                    </Text>
                                    <Text style={[styles.dayTemp, styles.dayLow]}>
                                        {day.lowF !== undefined && <><Text style={styles.dayArrow}>↓</Text>{day.lowF}°</>}
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </View>
                )}
            </View>

            <View style={styles.aiSummaryCard}>
                <Text style={styles.aiEyebrow}>AI SUMMARY — NOT YET IMPLEMENTED</Text>
                <Text style={styles.aiPlaceholderText}>
                    A short, plain-language summary of current conditions and alerts will appear here once the AI summary feature is built.
                </Text>
            </View>

            <View style={styles.historySection}>
                <Text style={styles.sectionLabel}>ALERT HISTORY · PAST 7 DAYS</Text>
                {historyMessage !== '' && <Text style={styles.mutedSmall}>{historyMessage}</Text>}
                {history.map(item => (
                    <View key={item.id} style={styles.historyRow}>
                        <View style={[styles.dot, { backgroundColor: colors.severity[item.severity] }]} />
                        <View style={styles.historyTextGroup}>
                            <Text style={styles.historyHeadline}>{item.headline}</Text>
                            <Text style={styles.mutedSmall}>{item.dateRangeLabel}</Text>
                        </View>
                        <Text style={styles.expiredTag}>{item.cancelled ? 'Cancelled' : 'Expired'}</Text>
                    </View>
                ))}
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
    );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between' },
    backButton: {
        width: 36, height: 36, borderRadius: radius.pill,
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
        alignItems: 'center', justifyContent: 'center',
    },
    cityTitle: { ...typography.h1, color: colors.text },
    mutedCaption: { ...typography.caption, color: colors.textMuted },
    alertCard: {
        backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
        borderTopWidth: 3, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm,
    },
    alertEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    eyebrow: { ...typography.caption, fontFamily: fonts.bold, letterSpacing: 1, color: colors.textMuted },
    alertHeadline: { ...typography.h2, color: colors.text },
    alertDescription: { ...typography.body, color: colors.text, lineHeight: 20 },
    alertSection: { gap: 4 },
    alertItemRow: { flexDirection: 'row', gap: spacing.sm, paddingLeft: spacing.xs },
    alertItemText: { flex: 1 },
    instructionBox: {
        backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.sm,
    },
    instructionParagraph: { marginTop: spacing.xs },
    dot: { width: 8, height: 8, borderRadius: radius.pill },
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
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
    statChip: {
        width: '48.5%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
        padding: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    },
    statTextGroup: { flex: 1, gap: 2 },
    statLabel: { ...typography.micro, color: colors.textMuted },
    statValue: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
    forecastSection: { gap: spacing.sm },
    forecastHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sectionLabel: { ...typography.label, color: colors.textMuted },
    tabToggle: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 3, gap: 2 },
    tabButton: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: radius.pill },
    tabButtonActive: { backgroundColor: colors.surface },
    tabButtonText: { ...typography.caption, fontFamily: fonts.semiBold, color: colors.textMuted },
    tabButtonTextActive: { color: colors.text },
    hourCard: {
        width: 68, alignItems: 'center', gap: 6, backgroundColor: colors.surface,
        borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
        padding: spacing.sm, marginRight: spacing.sm,
    },
    hourLabel: { ...typography.micro, letterSpacing: 0, color: colors.textMuted },
    hourTemp: { ...typography.body, fontFamily: fonts.bold, color: colors.text },
    mutedSmall: { ...typography.caption, color: colors.textMuted },
    dayRow: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border,
    },
    // Wide enough for "Tonight", the longest label.
    dayLabel: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text, width: 64 },
    dayTemps: { flexDirection: 'row', marginLeft: 'auto', gap: spacing.sm },
    // Same size for both, so neither reads as the "main" number; the arrows
    // say which is which.
    dayTemp: { ...typography.body, fontFamily: fonts.semiBold, fontVariant: ['tabular-nums'], width: 48, textAlign: 'right' },
    dayHigh: { color: colors.text },
    dayLow: { color: colors.textMuted },
    dayArrow: { fontFamily: fonts.bold, color: colors.textMuted },
    aiSummaryCard: {
        backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent,
        borderStyle: 'dashed', borderRadius: radius.md, padding: spacing.md, gap: spacing.xs,
    },
    aiEyebrow: { ...typography.label, letterSpacing: 1, color: colors.accent },
    aiPlaceholderText: { ...typography.body, fontFamily: fonts.italic, color: colors.textMuted, lineHeight: 20 },
    historySection: { gap: spacing.xs },
    historyRow: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border,
    },
    historyTextGroup: { flex: 1, gap: 2 },
    historyHeadline: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
    deleteButton: {
        borderWidth: 1, borderColor: colors.severity.extreme, borderRadius: radius.md,
        paddingVertical: spacing.sm + 4, alignItems: 'center',
    },
    deleteButtonPressed: { opacity: 0.7 },
    deleteButtonText: { ...typography.body, fontFamily: fonts.semiBold, color: colors.severity.extreme },
    expiredTag: {
        ...typography.micro, fontFamily: fonts.semiBold, letterSpacing: 0, color: colors.textMuted, backgroundColor: colors.surfaceAlt,
        borderRadius: radius.pill, paddingVertical: 3, paddingHorizontal: 8,
    },
});