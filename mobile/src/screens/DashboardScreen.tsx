import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocationCard } from '../components/LocationCard';
import { AlertSummaryBanner } from '../components/AlertSummaryBanner';
import { CurrentLocationCard } from '../components/CurrentLocationCard';
import { SideMenu } from '../components/SideMenu';
import { radius, spacing, typography, ThemeColors } from '../constants/theme';
import { SkyTintProvider, useClaimScreenTint, useThemedStyles } from '../theme/ThemeContext';
import { SkyBackdrop } from '../components/SkyBackdrop';
import { tintForCondition } from '../utils/skyTint';
import { severityRank } from '../utils/severity';
import { fetchAllWeather, fetchTopAlerts } from '../services/weather';
import { useLocations } from '../locations/LocationsContext';
import { useCurrentLocation } from '../locations/useCurrentLocation';
import { useDashboardSettings } from '../settings/DashboardSettingsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { LocationWeather, SavedLocation, WeatherAlert } from '../types';

// SPRINT 2: navigation wired via React Navigation (was a manual state swap
// in App.tsx last sprint — that broke the Android hardware back button,
// this doesn't).
//
// Alerts and weather are live from NWS via the backend (services/weather.ts),
// loaded once saved locations arrive and on pull-to-refresh. Saved
// locations come from GET /api/locations (locations/LocationsContext.tsx)
// and reload on pull-to-refresh too. The current-location card at the top
// follows the phone's location (locations/useCurrentLocation.ts) and can be
// turned off in Settings.
//
// Favorites (saved on the phone, settings/DashboardSettingsContext.tsx) come
// first, then everything else; in each group, locations with alerts lead.
// The alert banner only shows for an alert outside the favorites, which
// could otherwise be far down the list.

type DashboardNavProp = NativeStackNavigationProp<RootStackParamList, 'Dashboard'>;

export function DashboardScreen() {
  const navigation = useNavigation<DashboardNavProp>();
  const {
    locations,
    loading: locationsLoading,
    loadFailed: locationsFailed,
    reload: reloadLocations,
  } = useLocations();
  const { state: current, refresh: refreshCurrent, requestPermission } = useCurrentLocation();
  const { setShowCurrentLocation, favoriteIds, isFavorite } = useDashboardSettings();
  // The dashboard takes its tint from the current location's sky, or stays
  // neutral when there's no current location to go by.
  const tint = tintForCondition(current.status === 'ready' ? current.weather.snapshot.condition : undefined);
  useClaimScreenTint(tint);
  const styles = useThemedStyles(makeStyles, tint);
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
    await Promise.all([reloadLocations(), loadAlerts(), loadWeather(), refreshCurrent()]);
    setRefreshing(false);
  };

  const { favorites, others } = useMemo(() => {
    const bySeverity = [...locations].sort(
      (a, b) => severityRank(alerts[a.id]?.severity) - severityRank(alerts[b.id]?.severity),
    );
    return {
      favorites: bySeverity.filter(loc => favoriteIds.includes(loc.id)),
      others: bySeverity.filter(loc => !favoriteIds.includes(loc.id)),
    };
  }, [locations, alerts, favoriteIds]);

  // With no favorites, alerted locations already lead the one list, so the
  // banner would just repeat the first card.
  const bannerEntry = useMemo(() => {
    if (favorites.length === 0) return null;
    const withAlerts = others.filter(loc => alerts[loc.id]);
    if (withAlerts.length === 0) return null;
    const topLocation = withAlerts[0]; // already severity-sorted
    return { location: topLocation, alert: alerts[topLocation.id], count: withAlerts.length };
  }, [favorites, others, alerts]);

  // Group labels only once there's something to separate.
  const sections = useMemo(
    () =>
      // No sections at all when there are no locations, so the list's empty
      // message shows.
      locations.length === 0
        ? []
        : favorites.length === 0
        ? [{ title: '', data: others }]
        : [
            { title: 'Favorites', data: favorites },
            ...(others.length > 0 ? [{ title: 'Other locations', data: others }] : []),
          ],
    [locations, favorites, others],
  );

  const openDetail = (location: SavedLocation) =>
    navigation.navigate('LocationDetail', { location, alert: alerts[location.id], weather: weather[location.id] });

  const openCurrentDetail = () => {
    if (current.status !== 'ready') return;
    navigation.navigate('LocationDetail', {
      location: current.location,
      alert: current.alert,
      weather: current.weather,
      isCurrentLocation: true,
    });
  };

  const handleAddLocationPress = () => navigation.navigate('AddLocation');

  const errorMessages = [
    locationsFailed && 'Couldn’t load your saved locations. Pull down to retry.',
    failedCount > 0 &&
      (failedCount === locations.length
        ? 'Couldn’t load alerts. Pull down to retry.'
        : `Couldn’t load alerts for ${failedCount} location${failedCount === 1 ? '' : 's'}. Pull down to retry.`),
    weatherFailedCount > 0 &&
      (weatherFailedCount === locations.length
        ? 'Couldn’t load weather. Pull down to retry.'
        : `Couldn’t load weather for ${weatherFailedCount} location${weatherFailedCount === 1 ? '' : 's'}. Pull down to retry.`),
  ].filter((message): message is string => Boolean(message));

  return (
    <SkyTintProvider tint={tint}>
    <View style={styles.screen}>
    <SkyBackdrop />
    <View style={styles.container}>
      <SideMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenSettings={() => navigation.navigate('Settings')}
      />

      <View style={styles.headerRow}>
        <Pressable
          onPress={() => setMenuOpen(true)}
          style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}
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
          onPress={handleAddLocationPress}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Add a location"
          hitSlop={10}
        >
          {/* A plus drawn from two bars, matching the menu icon. */}
          <View style={styles.plusBar} />
          <View style={[styles.plusBar, styles.plusBarVertical]} />
        </Pressable>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            <CurrentLocationCard
              state={current}
              onPress={openCurrentDetail}
              onRetry={refreshCurrent}
              onAllow={requestPermission}
              onHide={() => setShowCurrentLocation(false)}
            />

            <AlertSummaryBanner
              topAlert={bannerEntry?.alert}
              topLocation={bannerEntry?.location}
              alertCount={bannerEntry?.count ?? 0}
              onPress={openDetail}
            />

            {errorMessages.map(message => (
              <Text key={message} style={styles.loadError}>{message}</Text>
            ))}
          </>
        }
        renderSectionHeader={({ section }) =>
          section.title ? <Text style={styles.sectionLabel}>{section.title}</Text> : null
        }
        ListEmptyComponent={
          locationsLoading ? (
            <Text style={styles.emptyText}>Loading your locations…</Text>
          ) : locationsFailed ? undefined : (
            <Text style={styles.emptyText}>No saved locations yet. Tap + to add one.</Text>
          )
        }
        renderItem={({ item }) => (
          <LocationCard
            location={item}
            snapshot={weather[item.id]?.snapshot}
            weatherLoading={weatherLoading}
            activeAlert={alerts[item.id]}
            isFavorite={isFavorite(item.id)}
            onPress={() => openDetail(item)}
          />
        )}
      />
    </View>
    </View>
    </SkyTintProvider>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: spacing.md, paddingTop: spacing.md },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  menuButton: { width: 28, gap: 5, paddingVertical: spacing.xs, marginRight: spacing.sm },
  menuBar: { height: 2, borderRadius: radius.pill, backgroundColor: colors.text },
  title: { ...typography.h1, color: colors.text, flex: 1 },
  addButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm },
  plusBar: { position: 'absolute', width: 22, height: 2, borderRadius: radius.pill, backgroundColor: colors.text },
  plusBarVertical: { transform: [{ rotate: '90deg' }] },
  pressed: { opacity: 0.7 },
  listContent: { paddingTop: spacing.xs, paddingBottom: spacing.lg },
  loadError: {
    ...typography.caption,
    color: colors.severity.severe,
    marginBottom: spacing.sm,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
