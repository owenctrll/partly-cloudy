import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocationCard } from '../components/LocationCard';
import { AlertSummaryBanner } from '../components/AlertSummaryBanner';
import { SideMenu } from '../components/SideMenu';
import { radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { severityRank } from '../utils/severity';
import { MOCK_LOCATIONS } from '../mocks/dashboardMockData';
import { fetchAllWeather, fetchTopAlerts } from '../services/weather';
import { restoreDefaultLocations } from '../services/locations';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { LocationWeather, SavedLocation, WeatherAlert } from '../types';

// SPRINT 2: navigation wired via React Navigation (was a manual state swap
// in App.tsx last sprint — that broke the Android hardware back button,
// this doesn't).
//
// Alerts and weather are live from NWS via the backend (services/weather.ts),
// loaded on mount and on pull-to-refresh. Locations start as the four mock
// defaults (src/mocks/dashboardMockData.ts); cities added from the search
// screen are saved to the backend but only shown until the app restarts,
// since the list isn't loaded from GET /api/locations yet.
//
// STILL OPEN: 5+ saved locations — long scroll vs. collapsing no-alert
// cities. Sorting below works either way.

type DashboardNavProp = NativeStackNavigationProp<RootStackParamList, 'Dashboard'>;

export function DashboardScreen() {
  const { scheme, toggleScheme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation<DashboardNavProp>();
  const route = useRoute<RouteProp<RootStackParamList, 'Dashboard'>>();
  const [locations, setLocations] = useState(MOCK_LOCATIONS);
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

  // Deleted from the detail screen, which pops back here with the id. The
  // param is cleared after so removing the same location again (after a
  // reset) still fires.
  const removedLocationId = route.params?.removedLocationId;
  useEffect(() => {
    if (removedLocationId) {
      setLocations(prev => prev.filter(loc => loc.id !== removedLocationId));
      navigation.setParams({ removedLocationId: undefined });
    }
  }, [removedLocationId, navigation]);

  // Saved from the search screen, which pops back here with it. Cleared
  // like removedLocationId above.
  const addedLocation = route.params?.addedLocation;
  useEffect(() => {
    if (addedLocation) {
      setLocations(prev => (prev.some(loc => loc.id === addedLocation.id) ? prev : [...prev, addedLocation]));
      navigation.setParams({ addedLocation: undefined });
    }
  }, [addedLocation, navigation]);

  // TEMP (testing delete, until location search can add cities): re-adds
  // the four default locations in the backend, then shows them again.
  // Shown whenever one of them is missing from the list.
  const defaultsMissing = MOCK_LOCATIONS.some(
    def => !locations.some(loc => loc.city === def.city && loc.state === def.state),
  );
  const [resetting, setResetting] = useState(false);
  const handleResetLocations = async () => {
    setResetting(true);
    try {
      await restoreDefaultLocations();
      // Locations here are still the mock list. Once the dashboard loads
      // them from GET /api/locations, reload from the backend instead.
      setLocations(MOCK_LOCATIONS);
    } catch (e) {
      console.warn('Couldn’t restore default locations', e);
      Alert.alert('Couldn’t reset locations', 'Make sure you’re signed in and the backend is running.');
    } finally {
      setResetting(false);
    }
  };

  useEffect(() => {
    loadAlerts();
    loadWeather();
  }, [loadAlerts, loadWeather]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadAlerts(), loadWeather()]);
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

  const handleAddLocationPress = () =>
    navigation.navigate('AddLocation', {
      savedCities: locations.map(({ city, state }) => ({ city, state })),
    });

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
        <Text style={styles.searchPlaceholderText}>+ Search a US city to add</Text>
      </Pressable>

      {__DEV__ && defaultsMissing && (
        <Pressable
          onPress={handleResetLocations}
          disabled={resetting}
          style={({ pressed }) => [styles.resetButton, pressed && styles.themeTogglePressed]}
          accessibilityRole="button"
          accessibilityLabel="Reset locations"
        >
          <Text style={styles.resetButtonText}>
            {resetting ? 'Resetting…' : 'Reset locations (dev only)'}
          </Text>
        </Pressable>
      )}

      <FlatList
        style={styles.list}
        data={sortedLocations}
        keyExtractor={item => item.id}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No saved locations yet — search above to add one.
          </Text>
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
  menuBar: { height: 2, borderRadius: 1, backgroundColor: colors.text },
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
  themeToggleText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  alertLoadError: {
    ...typography.caption,
    color: colors.severity.severe,
    marginBottom: spacing.sm,
  },
  searchPlaceholder: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  searchPlaceholderText: { ...typography.body, color: colors.textMuted },
  resetButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.lg,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  resetButtonText: { ...typography.caption, color: colors.accent, fontWeight: '600' },
  list: { marginTop: spacing.xs },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});