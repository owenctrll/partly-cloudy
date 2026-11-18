import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocationCard, RowPosition } from '../components/LocationCard';
import { AlertEntry, AlertsNowPanel } from '../components/AlertsNowPanel';
import { CurrentLocationCard, type SaveCityOffer } from '../components/CurrentLocationCard';
import { SideMenu } from '../components/SideMenu';
import { radius, spacing, typography, ThemeColors } from '../constants/theme';
import { SkyTintProvider, useClaimScreenTint, useThemedStyles } from '../theme/ThemeContext';
import { SkyBackdrop } from '../components/SkyBackdrop';
import { dashboardTint } from '../utils/skyTint';
import { compareAlerts } from '../utils/alertLevel';
import { useAutoRefresh } from '../utils/useAutoRefresh';
import { fetchAllWeather, fetchTopAlerts, keepWhereFailed } from '../services/weather';
import { useLocations } from '../locations/LocationsContext';
import { useCurrentLocation } from '../locations/useCurrentLocation';
import { cityKey, findCity, isCitySaved } from '../locations/currentCity';
import { useDashboardSettings } from '../settings/DashboardSettingsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { LocationWeather, SavedLocation, WeatherAlert } from '../types';
import { useNotificationSettings } from '../settings/NotificationSettingsContext';

// SPRINT 2: navigation wired via React Navigation (was a manual state swap
// in App.tsx last sprint — that broke the Android hardware back button,
// this doesn't).
//
// Alerts and weather are live from NWS via the backend (services/weather.ts),
// loaded once saved locations arrive, on pull-to-refresh, and on their own every
// few minutes (utils/useAutoRefresh.ts). Saved
// locations come from GET /api/locations (locations/LocationsContext.tsx)
// and reload on pull-to-refresh too. The current-location card at the top
// follows the phone's location (locations/useCurrentLocation.ts) and can be
// turned off in Settings.
//
// Alerts come first: the Alerts now panel lists every active alert across
// the saved places and the current location, most urgent first. Then the
// current-location card, then Favorites (saved on the phone,
// settings/DashboardSettingsContext.tsx) and everything else; in each group,
// locations with alerts lead.

type DashboardNavProp = NativeStackNavigationProp<RootStackParamList, 'Dashboard'>;

export function DashboardScreen() {
  const navigation = useNavigation<DashboardNavProp>();
  const {
    locations,
    loading: locationsLoading,
    loadFailed: locationsFailed,
    reload: reloadLocations,
    add: addLocation,
  } = useLocations();
  const {
    state: current,
    refresh: refreshCurrent,
    refreshInBackground: refreshCurrentInBackground,
    requestPermission,
  } = useCurrentLocation();
  const {
    loaded: dashboardSettingsLoaded,
    setShowCurrentLocation,
    dismissedCityOffers,
    dismissCityOffer,
  } = useDashboardSettings();
  const [addingCurrentCity, setAddingCurrentCity] = useState(false);
  const { settings } = useNotificationSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState<Record<string, WeatherAlert>>({});
  const [allAlerts, setAllAlerts] = useState<Record<string, WeatherAlert[]>>({});
  const [failedCount, setFailedCount] = useState(0);
  const [alertsLoaded, setAlertsLoaded] = useState(false);
  const [weather, setWeather] = useState<Record<string, LocationWeather>>({});
  const [weatherFailedCount, setWeatherFailedCount] = useState(0);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Bumped per load, so an older load that finishes late can't overwrite a
  // newer one.
  const latestAlertsLoad = useRef(0);
  const latestWeatherLoad = useRef(0);

  const loadAlerts = useCallback(async () => {
    const loadId = ++latestAlertsLoad.current;
    const result = await fetchTopAlerts(locations);
    if (loadId !== latestAlertsLoad.current) return;
    setAlerts(prev => keepWhereFailed(prev, result.alerts, result.failedIds));
    setAllAlerts(prev => keepWhereFailed(prev, result.allAlerts, result.failedIds));
    setFailedCount(result.failedCount);
    setAlertsLoaded(true);
  }, [locations]);

  const loadWeather = useCallback(async () => {
    const loadId = ++latestWeatherLoad.current;
    const result = await fetchAllWeather(locations);
    if (loadId !== latestWeatherLoad.current) return;
    setWeather(prev => keepWhereFailed(prev, result.weather, result.failedIds));
    setWeatherFailedCount(result.failedCount);
    setWeatherLoading(false);
  }, [locations]);

  useEffect(() => {
    if (locationsLoading) return;
    loadAlerts();
    loadWeather();
  }, [locationsLoading, loadAlerts, loadWeather]);

  useAutoRefresh(() => {
    loadAlerts();
    loadWeather();
    refreshCurrentInBackground();
  }, !locationsLoading);

  const handleRefresh = async () => {
    setRefreshing(true);
    // If the saved list changed, the effect above refetches for the new one.
    await Promise.all([reloadLocations(), loadAlerts(), loadWeather(), refreshCurrent()]);
    setRefreshing(false);
  };

  const { favorites, others } = useMemo(() => {
    // Places with alerts first, most urgent first; the rest keep their order.
    const byUrgency = [...locations].sort((a, b) => {
      const alertA = alerts[a.id], alertB = alerts[b.id];
      if (alertA && alertB) return compareAlerts(alertA, alertB);
      return alertA ? -1 : alertB ? 1 : 0;
    });
    return {
      favorites: byUrgency.filter(loc => settings.favorites.includes(loc.id)),
      others: byUrgency.filter(loc => !settings.favorites.includes(loc.id)),
    };
  }, [locations, alerts, settings.favorites]);

  // The dashboard takes its tint from the current location's sky, or from
  // the first place in the list when there's no current location.
  const tint = dashboardTint(
    current.status === 'ready' ? current.weather.snapshot.condition : current.status === 'loading' ? 'loading' : undefined,
    [...favorites, ...others].map(loc => weather[loc.id]?.snapshot.condition),
  );
  useClaimScreenTint(tint);
  const styles = useThemedStyles(makeStyles, tint);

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

  // Offer to save the current city when it isn't saved yet, since alerts
  // only cover saved places. Only once the saved list has loaded, so it
  // doesn't flash for a city that turns out to be saved.
  const currentCity = current.status === 'ready' ? current.location : undefined;
  const cityOffer: SaveCityOffer | undefined =
    currentCity &&
    !locationsLoading &&
    !locationsFailed &&
    dashboardSettingsLoaded &&
    !isCitySaved(locations, currentCity) &&
    !dismissedCityOffers.includes(cityKey(currentCity))
      ? {
          adding: addingCurrentCity,
          onAdd: async () => {
            setAddingCurrentCity(true);
            try {
              await addLocation(await findCity(currentCity));
              AccessibilityInfo.announceForAccessibility(
                `Added ${currentCity.city}. You’ll get alerts for it.`,
              );
            } catch (e) {
              console.warn('Couldn’t add the current city', e);
              Alert.alert(
                'Couldn’t add this city',
                `Try again, or add ${currentCity.city} with the + button.`,
              );
            } finally {
              setAddingCurrentCity(false);
            }
          },
          onDismiss: () => dismissCityOffer(cityKey(currentCity)),
        }
      : undefined;

  const openCurrentDetail = () => {
    if (current.status !== 'ready') return;
    navigation.navigate('LocationDetail', {
      location: current.location,
      alert: current.alert,
      weather: current.weather,
      isCurrentLocation: true,
    });
  };

  const handleAddLocationPress = () => navigation.navigate('AddLocation', { tint });

  // Every place's alert for the panel. The current location is often one of
  // the saved places too; then it's listed once, as "your location".
  const placeName = (loc: SavedLocation) => (loc.state ? `${loc.city}, ${loc.state}` : loc.city);
  const currentName = current.status === 'ready' ? placeName(current.location) : null;
  const currentIsSaved = currentName !== null && locations.some(loc => placeName(loc) === currentName);
  const alertEntries: AlertEntry[] = locations.flatMap(loc =>
    (allAlerts[loc.id] ?? []).map(alert => ({
      key: `${loc.id}-${alert.id}`,
      place: placeName(loc),
      isCurrentLocation: placeName(loc) === currentName,
      alert,
      onPress: () => openDetail(loc),
    })),
  );
  // Matching by name isn't matching by place: the phone can be inside a
  // warning that doesn't reach the saved point with the same name, so the
  // current location's alert is added unless it's that same alert.
  if (current.status === 'ready' && current.alert && !alertEntries.some(entry => entry.alert.id === current.alert?.id)) {
    alertEntries.push({
      key: 'current-location',
      place: placeName(current.location),
      isCurrentLocation: true,
      alert: current.alert,
      onPress: openCurrentDetail,
    });
  }
  const currentCounted = current.status === 'ready' && !currentIsSaved;
  const placeCount = locations.length + (currentCounted ? 1 : 0);
  // A current location whose alert check failed counts as a place that
  // couldn't be checked, never as one with no alerts.
  const alertsFailedCount = failedCount + (currentCounted && current.alertsFailed ? 1 : 0);
  // If every check failed but alerts are still known from the last one, they
  // stay listed: the connection dropping is no reason to hide a warning.
  const alertsStatus = !alertsLoaded
    ? 'loading'
    : placeCount > 0 && alertsFailedCount === placeCount && alertEntries.length === 0
    ? 'failed'
    : 'ready';

  // Alert failures show in the Alerts now panel instead, where they can't be
  // mistaken for "no alerts".
  // Offline, everything fails at once, so that's one line instead of one per
  // request. Cards keep what they last had, so a failed reload is a refresh
  // problem, not a missing list.
  const allWeatherFailed = weatherFailedCount > 0 && weatherFailedCount === locations.length;
  const tryAgain = 'Pull down to try again.';
  const errorMessages = (
    locationsFailed && allWeatherFailed
      ? [`Couldn’t refresh your locations or their weather. ${tryAgain}`]
      : [
          locationsFailed &&
            (locations.length > 0
              ? `Couldn’t refresh your saved locations. ${tryAgain}`
              : `Couldn’t load your saved locations. ${tryAgain}`),
          weatherFailedCount > 0 &&
            (allWeatherFailed
              ? `Couldn’t get the latest weather. ${tryAgain}`
              : `Couldn’t get the latest weather for ${weatherFailedCount} location${weatherFailedCount === 1 ? '' : 's'}. ${tryAgain}`),
        ]
  ).filter((message): message is string => Boolean(message));

  return (
    <SkyTintProvider tint={tint}>
    <View style={styles.screen}>
    <SkyBackdrop />
    <View style={styles.container}>
      <SideMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenSettings={() => navigation.navigate('Settings', { tint })}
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
            <AlertsNowPanel
              entries={alertEntries}
              status={alertsStatus}
              placeCount={placeCount}
              failedCount={alertsFailedCount}
            />

            <CurrentLocationCard
              state={current}
              offer={cityOffer}
              onPress={openCurrentDetail}
              onRetry={refreshCurrent}
              onAllow={requestPermission}
              onHide={() => setShowCurrentLocation(false)}
            />

            {errorMessages.map(message => (
              <Text key={message} style={styles.loadError}>{message}</Text>
            ))}
          </>
        }
        renderSectionHeader={({ section }) =>
          section.title ? <Text style={styles.sectionLabel} accessibilityRole="header">{section.title}</Text> : null
        }
        ListEmptyComponent={
          locationsLoading ? (
            <Text style={styles.emptyText}>Loading your locations…</Text>
          ) : locationsFailed ? undefined : (
            <Text style={styles.emptyText}>No saved locations yet. Tap + to add one.</Text>
          )
        }
        renderItem={({ item, index, section }) => (
          <LocationCard
            position={rowPosition(index, section.data.length)}
            location={item}
            snapshot={weather[item.id]?.snapshot}
            weatherLoading={weatherLoading}
            activeAlert={alerts[item.id]}
            moreAlerts={Math.max((allAlerts[item.id]?.length ?? 0) - 1, 0)}
            isFavorite={settings.favorites.includes(item.id)}
            onPress={() => openDetail(item)}
          />
        )}
      />
    </View>
    </View>
    </SkyTintProvider>
  );
}

const rowPosition = (index: number, count: number): RowPosition =>
  count === 1 ? 'only' : index === 0 ? 'first' : index === count - 1 ? 'last' : 'middle';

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
    ...typography.heading,
    color: colors.accentLarge,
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
