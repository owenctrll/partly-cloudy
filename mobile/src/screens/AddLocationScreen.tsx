import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { Chevron } from '../components/Chevron';
import { SkyBackdrop } from '../components/SkyBackdrop';
import { SkyTintProvider, useClaimScreenTint, useTheme, useThemedStyles } from '../theme/ThemeContext';
import { searchLocations, type LocationSearchResult } from '../services/locations';
import { useLocations } from '../locations/LocationsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';

// SPRINT 3: location search. Searches US cities through the backend
// (LocationIQ), and tapping a result saves it with POST /api/locations,
// then goes back to the dashboard, which shows it.
//
// The screen keeps the dashboard's sky tint (passed in the route, so it
// doesn't look up the phone's location again), and the results sit on one
// card with dividers like the dashboard's lists.

type Props = NativeStackScreenProps<RootStackParamList, 'AddLocation'>;

// Wait for a pause in typing before searching — LocationIQ's free tier
// allows about 2 requests a second.
const SEARCH_DELAY_MS = 400;
const MIN_QUERY_LENGTH = 3;

export function AddLocationScreen({ navigation, route }: Props) {
  const tint = route.params?.tint ?? 'cloudy';
  useClaimScreenTint(tint);
  const { colors } = useTheme(tint);
  const styles = useThemedStyles(makeStyles, tint);
  const { locations, add } = useLocations();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  // Bumped by "Try again" to rerun the same search.
  const [retries, setRetries] = useState(0);
  const [addingPlaceId, setAddingPlaceId] = useState<string | null>(null);
  // Bumped per search so a slow response for an older query can't
  // overwrite newer results.
  const latestSearch = useRef(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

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
  }, [trimmed, retries]);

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

  const clear = () => {
    setQuery('');
    input.current?.focus();
  };

  // Details after the city, minus the country and ZIP code (autocomplete
  // adds one), e.g. "Payne County, Oklahoma".
  const describe = (result: LocationSearchResult) =>
    result.displayName
      .split(', ')
      .slice(1)
      .filter(part => part !== 'USA' && part !== 'United States' && !/^\d{5}(-\d{4})?$/.test(part))
      .join(', ');

  // What shows when there are no results to list. Searching only shows
  // here before the first results arrive; after that the spinner in the
  // field is enough.
  const renderEmpty = () => {
    if (trimmed.length < MIN_QUERY_LENGTH) {
      return (
        <View style={styles.message}>
          <Text style={styles.messageTitle}>Find a city or town</Text>
          <Text style={styles.messageText}>
            Search any place in the US. Its weather and alerts will show up on your dashboard.
          </Text>
        </View>
      );
    }
    if (searchFailed) {
      return (
        <View style={styles.message}>
          <Text style={styles.messageTitle}>Couldn’t search right now</Text>
          <Text style={styles.messageText}>Check your connection and try again.</Text>
          <Pressable
            onPress={() => setRetries(n => n + 1)}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    if (searching) {
      return (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <Text style={styles.messageText}>Searching…</Text>
        </View>
      );
    }
    return (
      <View style={styles.message} accessibilityLiveRegion="polite">
        <Text style={styles.messageTitle}>No US cities match “{trimmed}”</Text>
        <Text style={styles.messageText}>Check the spelling, or try a larger town nearby.</Text>
      </View>
    );
  };

  return (
    <SkyTintProvider tint={tint}>
    <View style={styles.screen}>
      <SkyBackdrop />
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Back to dashboard"
          >
            <Chevron direction="left" color={colors.text} />
          </Pressable>
          <Text style={styles.title} accessibilityRole="header">Add Location</Text>
        </View>

        <View style={[styles.searchBox, focused && styles.searchBoxFocused]}>
          <SearchIcon color={colors.textMuted} />
          <TextInput
            ref={input}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search a US city"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search a US city"
          />
          {searching && <ActivityIndicator color={colors.accent} accessibilityLabel="Searching" />}
          {query.length > 0 && (
            <Pressable
              onPress={clear}
              style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <ClearIcon color={colors.textMuted} />
            </Pressable>
          )}
        </View>

        <FlatList
          data={results}
          keyExtractor={item => item.placeId || `${item.latitude},${item.longitude}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={renderEmpty}
          renderItem={({ item, index }) => {
            const saved = isSaved(item);
            const adding = addingPlaceId === item.placeId;
            const first = index === 0, last = index === results.length - 1;
            return (
              <Pressable
                onPress={() => handleSelect(item)}
                disabled={saved || addingPlaceId !== null}
                style={({ pressed }) => [
                  styles.result,
                  first && styles.resultFirst,
                  last && styles.resultLast,
                  pressed && styles.resultPressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{ disabled: saved || addingPlaceId !== null, busy: adding }}
                accessibilityLabel={
                  saved
                    ? `${item.city}, ${item.state}, already on your dashboard`
                    : `Add ${item.city}, ${item.state}${describe(item) ? `, ${describe(item)}` : ''}`
                }
              >
                <View style={styles.resultText}>
                  <Text style={styles.resultCity}>{item.city}, {item.state}</Text>
                  <Text style={styles.resultDetail} numberOfLines={1}>{describe(item)}</Text>
                </View>
                {adding ? (
                  <ActivityIndicator color={colors.accent} />
                ) : saved ? (
                  <View style={styles.added}>
                    <CheckIcon color={colors.textMuted} />
                    <Text style={styles.addedText}>Added</Text>
                  </View>
                ) : (
                  <View style={styles.addPill}>
                    <Text style={styles.addText}>+ Add</Text>
                  </View>
                )}
              </Pressable>
            );
          }}
        />
      </View>
    </View>
    </SkyTintProvider>
  );
}

// Small line icons for the search field and saved rows, drawn like Star so
// they're the same on every phone. All decorative: the field, button and
// row labels say what they mean.

function SearchIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" accessible={false}>
      <Circle cx={10.5} cy={10.5} r={6.5} fill="none" stroke={color} strokeWidth={2} />
      <Line x1={15.5} y1={15.5} x2={20.5} y2={20.5} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ClearIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" accessible={false}>
      <Line x1={6} y1={6} x2={18} y2={18} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={18} y1={6} x2={6} y2={18} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function CheckIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" accessible={false}>
      <Path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, padding: spacing.md, paddingBottom: 0, gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backButton: {
    width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { ...typography.h1, color: colors.text, flex: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingLeft: 14,
    paddingRight: spacing.xs,
  },
  searchBoxFocused: { borderColor: colors.accent },
  searchInput: { ...typography.body, fontSize: 16, flex: 1, color: colors.text, paddingVertical: 12 },
  clearButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  listContent: { paddingBottom: spacing.lg },
  // Same shape as the dashboard's grouped rows: each row draws its sides and
  // a top line, which is the divider; the first and last round the card.
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  resultFirst: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  resultLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
  resultPressed: { backgroundColor: colors.surfaceAlt },
  resultText: { flex: 1, minWidth: 0, gap: 2 },
  resultCity: { ...typography.h2, fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  resultDetail: { ...typography.bodySmall, fontSize: 14, color: colors.textMuted },
  addPill: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  addText: { ...typography.bodySmall, fontSize: 14, fontFamily: fonts.bold, color: colors.accent },
  added: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.xs },
  addedText: { ...typography.bodySmall, fontSize: 14, fontFamily: fonts.semiBold, color: colors.textMuted },
  message: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.lg, paddingHorizontal: spacing.md },
  messageTitle: { ...typography.h2, fontSize: 17, color: colors.text, textAlign: 'center' },
  messageText: { ...typography.body, color: colors.textMuted, textAlign: 'center', maxWidth: 300 },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.text,
  },
  retryText: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
});
