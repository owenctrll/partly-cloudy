import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocationCard } from '../components/LocationCard';
import { AlertSummaryBanner } from '../components/AlertSummaryBanner';
import { SideMenu } from '../components/SideMenu';
import { radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { severityRank } from '../utils/severity';
import { MOCK_SNAPSHOTS } from '../mocks/dashboardMockData';
import { fetchTopAlerts } from '../services/weather';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { SavedLocation, WeatherAlert } from '../types';
import { getIdToken } from '../services/auth';

// SPRINT 2: navigation wired via React Navigation (was a manual state swap
// in App.tsx last sprint — that broke the Android hardware back button,
// this doesn't).
//
// Alerts are live from NWS via the backend (services/weather.ts), loaded on
// mount and on pull-to-refresh. Locations (the four defaults) and the
// temp/wind/forecast snapshot are still mock — see
// src/mocks/dashboardMockData.ts.
//
// STILL OPEN: 5+ saved locations — long scroll vs. collapsing no-alert
// cities. Sorting below works either way.

type DashboardNavProp = NativeStackNavigationProp<RootStackParamList, 'Dashboard'>;

export function DashboardScreen() {
  const { scheme, toggleScheme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation<DashboardNavProp>();
  const [locations, setLocations] = useState<SavedLocation[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState<Record<string, WeatherAlert>>({});
  const [failedCount, setFailedCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [locationsError, setLocationsError] = useState<string | null>(null);

  const loadLocations = useCallback(async () => {
    try {
      const token = await getIdToken();

      const response = await fetch('http://10.0.2.2:8080/api/locations', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to load locations (${response.status})`);
      }

      const data = await response.json();

      const savedLocations: SavedLocation[] = data.map((location: any) => ({
        id: location.locationId,
        city: location.cityName,
        state: location.stateName,
        latitude: location.latitude,
        longitude: location.longitude,
        notificationsEnabled: true,
      }));

      setLocations(savedLocations);
      setLocationsError(null);
    } catch (error) {
      console.error('Error loading locations:', error);
      setLocationsError('Could not load saved locations. Pull down to retry.');
    }
  }, []);

  const loadAlerts = useCallback(async () => {
    const result = await fetchTopAlerts(locations);
    setAlerts(result.alerts);
    setFailedCount(result.failedCount);
  }, [locations]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  useEffect(() => {
    if (locations.length === 0) {
      setAlerts({});
      setFailedCount(0);
      return;
    }

    loadAlerts();
  }, [loadAlerts, locations.length]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadLocations();
    } finally {
      setRefreshing(false);
    }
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
    navigation.navigate('LocationDetail', { location, alert: alerts[location.id] });

  const handleAddLocationPress = () => {
    Alert.alert(
      'Not wired yet',
      'Location search will connect once the backend location-search endpoint and API key handling are decided with the team.',
    );
  };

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

      {locationsError && (
        <Text style={styles.alertLoadError}>
          {locationsError}
        </Text>
      )}

      {failedCount > 0 && (
        <Text style={styles.alertLoadError}>
          {failedCount === locations.length
            ? 'Couldn’t load alerts. Pull down to retry.'
            : `Couldn’t load alerts for ${failedCount} location${failedCount === 1 ? '' : 's'}. Pull down to retry.`}
        </Text>
      )}

      <View style={styles.searchPlaceholder}>
        <Text onPress={handleAddLocationPress} style={styles.searchPlaceholderText}>
          + Search a US city to add (Sprint 3)
        </Text>
      </View>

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
            snapshot={MOCK_SNAPSHOTS[item.id]}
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
  list: { marginTop: spacing.xs },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});