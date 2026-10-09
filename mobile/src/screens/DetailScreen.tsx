import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { MOCK_SNAPSHOTS } from '../mocks/dashboardMockData';
import {
    MOCK_CONDITION_STATS,
    MOCK_HOURLY_FORECAST,
    MOCK_DAILY_FORECAST,
    MOCK_ALERT_HISTORY,
} from '../mocks/locationDetailMockData';

// SPRINT 2: reached from the dashboard via React Navigation. City, current
// temp/forecast come from the tapped location (same mock data the dashboard
// uses); the active alert is the live one the dashboard passes in. Stats, hourly/daily forecast and alert
// history are still the Stillwater, OK mock scenario for every location until
// live NWS data is wired. Icons deferred (no react-native-svg yet); weather
// conditions shown as plain text labels for now.

const CONDITION_LABELS: Record<string, string> = {
    sun: 'Sun',
    cloud: 'Cloud',
    rain: 'Rain',
    storm: 'Storm',
};

type Props = NativeStackScreenProps<RootStackParamList, 'LocationDetail'>;

const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function DetailScreen({ navigation, route }: Props) {
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const { location, alert } = route.params;
    const [forecastView, setForecastView] = useState<'hourly' | 'daily'>('hourly');

    const snapshot = MOCK_SNAPSHOTS[location.id];

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.headerRow}>
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Back to dashboard">
                    <Text style={styles.backButtonText}>{'<'}</Text>
                </Pressable>
            </View>

            <View style={styles.titleBlock}>
                <Text style={styles.cityTitle}>{location.city}, {location.state}</Text>
                <Text style={styles.mutedCaption}>Updated 2 minutes ago</Text>
            </View>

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
                            <Text style={styles.alertDescription}>{alert.instruction}</Text>
                        </View>
                    )}
                    <Text style={styles.mutedCaption}>Expires {formatTime(alert.expires)}</Text>
                </View>
            )}

            <View style={styles.heroCard}>
                <View style={styles.heroTopRow}>
                    <Text style={styles.tempText}>{snapshot ? `${snapshot.temperatureF}°` : '--'}</Text>
                    <Text style={styles.heroForecastText}>{snapshot?.shortForecast ?? 'No data'}</Text>
                </View>
                <View style={styles.statsGrid}>
                    {MOCK_CONDITION_STATS.map(stat => (
                        <View key={stat.label} style={styles.statChip}>
                            <Text style={styles.statLabel}>{stat.label.toUpperCase()}</Text>
                            <Text style={styles.statValue}>{stat.value}</Text>
                        </View>
                    ))}
                </View>
            </View>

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

                {forecastView === 'hourly' ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {MOCK_HOURLY_FORECAST.map(hour => (
                            <View key={hour.label} style={styles.hourCard}>
                                <Text style={styles.hourLabel}>{hour.label}</Text>
                                <Text style={styles.conditionLabel}>{CONDITION_LABELS[hour.condition]}</Text>
                                <Text style={styles.hourTemp}>{hour.temperatureF}°</Text>
                                <Text style={styles.mutedSmall}>{hour.precipitationChance}%</Text>
                            </View>
                        ))}
                    </ScrollView>
                ) : (
                    <View>
                        {MOCK_DAILY_FORECAST.map(day => (
                            <View key={day.label} style={styles.dayRow}>
                                <Text style={styles.dayLabel}>{day.label}</Text>
                                <Text style={styles.conditionLabel}>{CONDITION_LABELS[day.condition]}</Text>
                                <Text style={styles.mutedSmall}>{day.precipitationChance}%</Text>
                                <Text style={styles.dayTemps}>
                                    <Text style={styles.dayHi}>{day.highF}°</Text>{' '}
                                    <Text style={styles.mutedSmall}>{day.lowF}°</Text>
                                </Text>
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
                <Text style={styles.sectionLabel}>ALERT HISTORY</Text>
                {MOCK_ALERT_HISTORY.map(item => (
                    <View key={item.id} style={styles.historyRow}>
                        <View style={[styles.dot, { backgroundColor: colors.severity[item.severity] }]} />
                        <View style={styles.historyTextGroup}>
                            <Text style={styles.historyHeadline}>{item.headline}</Text>
                            <Text style={styles.mutedSmall}>{item.dateRangeLabel}</Text>
                        </View>
                        <Text style={styles.expiredTag}>Expired</Text>
                    </View>
                ))}
            </View>
        </ScrollView>
    );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg },
    headerRow: { flexDirection: 'row' },
    backButton: {
        width: 36, height: 36, borderRadius: 18,
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
        alignItems: 'center', justifyContent: 'center',
    },
    backButtonText: { color: colors.text, fontSize: 16, fontWeight: '700' },
    titleBlock: { gap: 4 },
    cityTitle: { ...typography.h1, color: colors.text },
    mutedCaption: { ...typography.caption, color: colors.textMuted },
    alertCard: {
        backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
        borderTopWidth: 3, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm,
    },
    alertEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    eyebrow: { ...typography.caption, color: colors.textMuted, fontWeight: '700', letterSpacing: 1 },
    alertHeadline: { ...typography.h2, color: colors.text },
    alertDescription: { ...typography.body, color: colors.text, lineHeight: 20 },
    alertSection: { gap: 4 },
    alertItemRow: { flexDirection: 'row', gap: spacing.sm, paddingLeft: spacing.xs },
    alertItemText: { flex: 1 },
    instructionBox: {
        backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.sm,
    },
    dot: { width: 8, height: 8, borderRadius: 4 },
    heroCard: {
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
        borderRadius: radius.md, padding: spacing.lg, gap: spacing.md,
    },
    heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    tempText: { fontSize: 52, fontWeight: '700', color: colors.text },
    heroForecastText: { ...typography.body, color: colors.textMuted, maxWidth: 160, textAlign: 'right', paddingTop: 8 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    statChip: {
        width: '47%', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm,
        padding: spacing.sm, gap: 2,
    },
    statLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: colors.textMuted },
    statValue: { ...typography.body, fontWeight: '600', color: colors.text },
    forecastSection: { gap: spacing.sm },
    forecastHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: colors.textMuted },
    tabToggle: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: 20, padding: 3, gap: 2 },
    tabButton: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 17 },
    tabButtonActive: { backgroundColor: colors.surface },
    tabButtonText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
    tabButtonTextActive: { color: colors.text },
    hourCard: {
        width: 68, alignItems: 'center', gap: 6, backgroundColor: colors.surface,
        borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
        padding: spacing.sm, marginRight: spacing.sm,
    },
    hourLabel: { fontSize: 10, fontWeight: '700', color: colors.textMuted },
    conditionLabel: { fontSize: 11, color: colors.text },
    hourTemp: { fontSize: 14, fontWeight: '700', color: colors.text },
    mutedSmall: { fontSize: 11, color: colors.textMuted },
    dayRow: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border,
    },
    dayLabel: { ...typography.body, fontWeight: '600', color: colors.text, width: 52 },
    dayTemps: { marginLeft: 'auto' },
    dayHi: { fontWeight: '700', color: colors.text },
    aiSummaryCard: {
        backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent,
        borderStyle: 'dashed', borderRadius: radius.md, padding: spacing.md, gap: spacing.xs,
    },
    aiEyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.accent },
    aiPlaceholderText: { ...typography.body, color: colors.textMuted, fontStyle: 'italic', lineHeight: 20 },
    historySection: { gap: spacing.xs },
    historyRow: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border,
    },
    historyTextGroup: { flex: 1, gap: 2 },
    historyHeadline: { ...typography.body, fontWeight: '600', color: colors.text },
    expiredTag: {
        fontSize: 10, fontWeight: '600', color: colors.textMuted, backgroundColor: colors.surfaceAlt,
        borderRadius: 10, paddingVertical: 3, paddingHorizontal: 8,
    },
});