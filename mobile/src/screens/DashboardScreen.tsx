import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocationCard } from '../components/LocationCard';
import { AlertSummaryBanner } from '../components/AlertSummaryBanner';
import { SideMenu } from '../components/SideMenu';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { severityRank } from '../utils/severity';
import { fetchAllWeather, fetchTopAlerts } from '../services/weather';
import { useLocations } from '../locations/LocationsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { LocationWeather, SavedLocation, WeatherAlert } from '../types';

// SPRINT 2: navigation wired via React Navigation (was a manual state swap
// in App.tsx last sprint — that broke the Android hardware back button,
// this doesn't).
//
// Alerts and weather are live from NWS via the backend (services/weather.ts),
// loaded once saved locations arrive and on pull-to-refresh. Saved
// locations come from GET /api/locations (locations/LocationsContext.tsx)
// and reload on pull-to-refresh too.
//
// STILL OPEN: 5+ saved locations — long scroll vs. collapsing no-alert
// cities. Sorting below works either way.

type DashboardNavProp = NativeStackNavigationProp<RootStackParamList, 'Dashboard'>;

export function DashboardScreen() {
  const { scheme, toggleScheme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation<DashboardNavProp>();
  const {
    locations,
    loading: locationsLoading,
    loadFailed: locationsFailed,
    reload: reloadLocations,
  } = useLocations();
  const [menuOpen, setMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState<Record<string, WeatherAlert>>({});
  const [failedCount, setFailedCount] = useState(0);
  const [weather, setWeather] = useState<Record<string, LocationWeather>>({});
  const [weatherFailedCount, setWeatherFailedCount] = useState(0);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAlerts = useCallback(async () => {
    const result = await fetchTopAlerts(locations);
    setAlerts(result.alerts);
    setFailedCount(result.failedCount);
  }, [locations]);

  const loadWeather = useCallback(async () => {
    const result = await fetchAllWeather(locations);
    setWeather(result.weather);
    setWeatherFailedCount(result.failedCount);
    setWeatherLoading(false);
  }, [locations]);

  useEffect(() => {
    if (locationsLoading) return;
    loadAlerts();
    loadWeather();
  }, [locationsLoading, loadAlerts, loadWeather]);

  const handleRefresh = async () => {
    setRefreshing(true);
    // If the saved list changed, the effect above refetches for the new one.
    await Promise.all([reloadLocations(), loadAlerts(), loadWeather()]);
    setRefreshing(false);
  };

  const sortedLocations = useMemo(() => {
    return [...locations].sort((a, b) => {
      const rankA = severityRank(alerts[a.id]?.severity);
      const rankB = severityRank(alerts[b.id]?.severity);
      return rankA - rankB;
    });
  }, [locations, alerts]);

  const topAlertEntry = useMemo(() => {
    const withAlerts = sortedLocations.filter(loc => alerts[loc.id]);
    if (withAlerts.length === 0) return null;
    const topLocation = withAlerts[0]; // sortedLocations is already severity-sorted
    return { location: topLocation, alert: alerts[topLocation.id], count: withAlerts.length };
  }, [sortedLocations, alerts]);

  const openDetail = (location: SavedLocation) =>
    navigation.navigate('LocationDetail', { location, alert: alerts[location.id], weather: weather[location.id] });

  const handleAddLocationPress = () => navigation.navigate('AddLocation');

  return (
    <View style={styles.container}>
      <SideMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenSettings={() => navigation.navigate('Settings')}
      />

      <View style={styles.headerRow}>
        <Pressable
          onPress={() => setMenuOpen(true)}
          style={({ pressed }) => [styles.menuButton, pressed && styles.themeTogglePressed]}
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          hitSlop={8}
        >
          <View style={styles.menuBar} />
          <View style={styles.menuBar} />
          <View style={styles.menuBar} />
        </Pressable>
        <Text style={styles.title}>Your Locations</Text>
        <Pressable
          onPress={toggleScheme}
          style={({ pressed }) => [styles.themeToggle, pressed && styles.themeTogglePressed]}
          accessibilityRole="button"
          accessibilityLabel={`Switch to ${scheme === 'dark' ? 'light' : 'dark'} mode`}
        >
          <Text style={styles.themeToggleText}>{scheme === 'dark' ? '☾ Dark' : '☀\uFE0E Light'}</Text>
        </Pressable>
      </View>
      <AlertSummaryBanner
        topAlert={topAlertEntry?.alert}
        topLocation={topAlertEntry?.location}
        alertCount={topAlertEntry?.count ?? 0}
        onPress={openDetail}
      />

      {locationsFailed && (
        <Text style={styles.alertLoadError}>
          Couldn’t load your saved locations. Pull down to retry.
        </Text>
      )}

      {failedCount > 0 && (
        <Text style={styles.alertLoadError}>
          {failedCount === locations.length
            ? 'Couldn’t load alerts. Pull down to retry.'
            : `Couldn’t load alerts for ${failedCount} location${failedCount === 1 ? '' : 's'}. Pull down to retry.`}
        </Text>
      )}

      {weatherFailedCount > 0 && (
        <Text style={styles.alertLoadError}>
          {weatherFailedCount === locations.length
            ? 'Couldn’t load weather. Pull down to retry.'
            : `Couldn’t load weather for ${weatherFailedCount} location${weatherFailedCount === 1 ? '' : 's'}. Pull down to retry.`}
        </Text>
      )}

      <Pressable
        onPress={handleAddLocationPress}
        style={({ pressed }) => [styles.searchPlaceholder, pressed && styles.themeTogglePressed]}
        accessibilityRole="button"
        accessibilityLabel="Search a US city to add"
      >
        <Text style={styles.searchPlaceholderText}>Search a US city to add</Text>
        <Text style={styles.searchAddText}>+ Add</Text>
      </Pressable>

      <FlatList
        style={styles.list}
        data={sortedLocations}
        keyExtractor={item => item.id}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ListEmptyComponent={
          locationsLoading ? (
            <Text style={styles.emptyText}>Loading your locations…</Text>
          ) : locationsFailed ? undefined : (
            <Text style={styles.emptyText}>
              No saved locations yet — search above to add one.
            </Text>
          )
        }
        renderItem={({ item }) => (
          <LocationCard
            location={item}
            snapshot={weather[item.id]?.snapshot}
            weatherLoading={weatherLoading}
            activeAlert={alerts[item.id]}
            onPress={() => openDetail(item)}
          />
        )}
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  menuButton: { width: 28, gap: 5, paddingVertical: spacing.xs, marginRight: spacing.sm },
  menuBar: { height: 2, borderRadius: radius.pill, backgroundColor: colors.text },
  title: { ...typography.h1, color: colors.text, flex: 1 },
  themeToggle: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  themeTogglePressed: { opacity: 0.7 },
  themeToggleText: { ...typography.caption, fontFamily: fonts.semiBold, color: colors.text },
  alertLoadError: {
    ...typography.caption,
    color: colors.severity.severe,
    marginBottom: spacing.sm,
  },
  // Looks like the search field on the Add Location screen it opens.
  searchPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginBottom: spacing.md,
  },
  searchPlaceholderText: { ...typography.body, color: colors.textMuted },
  searchAddText: { ...typography.caption, fontFamily: fonts.bold, color: colors.accent },
  list: { marginTop: spacing.xs },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});