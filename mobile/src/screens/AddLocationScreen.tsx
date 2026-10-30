import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { Chevron } from '../components/Chevron';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { searchLocations, type LocationSearchResult } from '../services/locations';
import { useLocations } from '../locations/LocationsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';

// SPRINT 3: location search. Searches US cities through the backend
// (LocationIQ), and tapping a result saves it with POST /api/locations,
// then goes back to the dashboard, which shows it.

type Props = NativeStackScreenProps<RootStackParamList, 'AddLocation'>;

// Wait for a pause in typing before searching — LocationIQ's free tier
// allows about 2 requests a second.
const SEARCH_DELAY_MS = 400;
const MIN_QUERY_LENGTH = 3;

export function AddLocationScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { locations, add } = useLocations();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [addingPlaceId, setAddingPlaceId] = useState<string | null>(null);
  // Bumped per search so a slow response for an older query can't
  // overwrite newer results.
  const latestSearch = useRef(0);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < MIN_QUERY_LENGTH) {
      latestSearch.current++;
      setResults([]);
      setSearching(false);
      setSearchFailed(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const searchId = ++latestSearch.current;
      try {
        const found = await searchLocations(trimmed);
        if (searchId !== latestSearch.current) return;
        setResults(found);
        setSearchFailed(false);
      } catch (e) {
        if (searchId !== latestSearch.current) return;
        console.warn('Location search failed', e);
        setResults([]);
        setSearchFailed(true);
      } finally {
        if (searchId === latestSearch.current) setSearching(false);
      }
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const isSaved = (result: LocationSearchResult) =>
    locations.some(loc => loc.city === result.city && loc.state === result.state);

  const handleSelect = async (result: LocationSearchResult) => {
    if (addingPlaceId) return;
    setAddingPlaceId(result.placeId);
    try {
      await add(result);
      navigation.goBack();
    } catch (e) {
      console.warn('Couldn’t add location', e);
      Alert.alert('Couldn’t add location', 'Make sure you’re signed in and the backend is running.');
      setAddingPlaceId(null);
    }
  };

  // Details after the city, minus the country, e.g. "Payne County, Oklahoma".
  const describe = (result: LocationSearchResult) =>
    result.displayName
      .split(', ')
      .slice(1)
      .filter(part => part !== 'USA' && part !== 'United States')
      .join(', ');

  let emptyMessage = '';
  if (trimmed.length < MIN_QUERY_LENGTH) emptyMessage = 'Type a US city name to search.';
  else if (searchFailed) emptyMessage = 'Couldn’t search right now. Check your connection and try again.';
  else if (!searching) emptyMessage = `No US cities match “${trimmed}”.`;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Chevron direction="left" color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Add Location</Text>
      </View>

      <View style={styles.searchBox}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search a US city"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search a US city"
        />
        {searching && <ActivityIndicator color={colors.accent} />}
      </View>

      <FlatList
        data={results}
        keyExtractor={item => item.placeId || `${item.latitude},${item.longitude}`}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={emptyMessage ? <Text style={styles.emptyText}>{emptyMessage}</Text> : undefined}
        renderItem={({ item }) => {
          const saved = isSaved(item);
          const adding = addingPlaceId === item.placeId;
          return (
            <Pressable
              onPress={() => handleSelect(item)}
              disabled={saved || addingPlaceId !== null}
              style={({ pressed }) => [styles.result, (pressed || saved) && styles.resultDimmed]}
              accessibilityRole="button"
              accessibilityLabel={saved ? `${item.city}, ${item.state}, already added` : `Add ${item.city}, ${item.state}`}
            >
              <View style={styles.resultText}>
                <Text style={styles.resultCity}>{item.city}, {item.state}</Text>
                <Text style={styles.resultDetail} numberOfLines={1}>{describe(item)}</Text>
              </View>
              {adding ? (
                <ActivityIndicator color={colors.accent} />
              ) : (
                <Text style={styles.resultAction}>{saved ? 'Added' : '+ Add'}</Text>
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md, gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backButton: {
    width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { ...typography.h1, color: colors.text },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  searchInput: { ...typography.body, flex: 1, color: colors.text, paddingVertical: 12 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 12,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  resultDimmed: { opacity: 0.55 },
  resultText: { flex: 1, gap: 2 },
  resultCity: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
  resultDetail: { ...typography.caption, color: colors.textMuted },
  resultAction: { ...typography.caption, fontFamily: fonts.bold, color: colors.accent },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
