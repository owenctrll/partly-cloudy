import React, { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { LocationCard } from '../components/LocationCard';
import { AlertSummaryBanner } from '../components/AlertSummaryBanner';
import { colors, spacing, typography } from '../constants/theme';
import { severityRank } from '../utils/severity';
import { MOCK_ALERTS, MOCK_LOCATIONS, MOCK_SNAPSHOTS } from '../mocks/dashboardMockData';

// SPRINT 1 SCOPE: renders the approved dashboard layout against hardcoded
// mock data. No live backend calls yet — see README note before wiring
// this to the real Spring Boot API.
//
// STILL OPEN: 5+ saved locations — long scroll vs. collapsing no-alert
// cities. Sorting below works either way, so this isn't blocking.

export function DashboardScreen() {
  const [locations] = useState(MOCK_LOCATIONS);

  const sortedLocations = useMemo(() => {
    return [...locations].sort((a, b) => {
      const rankA = severityRank(MOCK_ALERTS[a.id]?.severity);
      const rankB = severityRank(MOCK_ALERTS[b.id]?.severity);
      return rankA - rankB;
    });
  }, [locations]);

  const topAlertEntry = useMemo(() => {
    const withAlerts = sortedLocations.filter(loc => MOCK_ALERTS[loc.id]);
    if (withAlerts.length === 0) return null;
    const topLocation = withAlerts[0]; // sortedLocations is already severity-sorted
    return { location: topLocation, alert: MOCK_ALERTS[topLocation.id], count: withAlerts.length };
  }, [sortedLocations]);

  

  const handleAddLocationPress = () => {
    Alert.alert(
      'Not wired yet',
      'Location search will connect once the backend location-search endpoint and API key handling are decided with the team.',
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Your Locations</Text>
      <AlertSummaryBanner
        topAlert={topAlertEntry?.alert}
        topLocation={topAlertEntry?.location}
        alertCount={topAlertEntry?.count ?? 0}
      />

      <View style={styles.searchPlaceholder}>
        <Text onPress={handleAddLocationPress} style={styles.searchPlaceholderText}>
          + Search a US city to add (Sprint 2)
        </Text>
      </View>

      <FlatList
        style={styles.list}
        data={sortedLocations}
        keyExtractor={item => item.id}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No saved locations yet — search above to add one.
          </Text>
        }
        renderItem={({ item }) => (
          <LocationCard
            location={item}
            snapshot={MOCK_SNAPSHOTS[item.id]}
            activeAlert={MOCK_ALERTS[item.id]}
            onPress={() =>
              Alert.alert(item.city, 'Detail screen navigation comes in a later sprint.')
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  title: { ...typography.h1, color: colors.text, marginBottom: spacing.sm },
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
