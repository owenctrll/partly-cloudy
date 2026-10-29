import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { Chevron } from '../components/Chevron';
import { ThemePreference, useTheme, useThemedStyles } from '../theme/ThemeContext';
import { useNotificationSettings } from '../settings/NotificationSettingsContext';
import { useDashboardSettings } from '../settings/DashboardSettingsContext';
import { fetchBackendUser, getCurrentUser, signOut, updateBackendDisplayName } from '../services/auth';
import { severityRank } from '../utils/severity';
import { useLocations } from '../locations/LocationsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { AlertSeverity } from '../types';
import { version as appVersion } from '../../package.json';

// SPRINT 3: settings layout + notification preferences.
//
// Notification choices are saved on-device only (see
// NotificationSettingsContext) — nothing delivers notifications yet.
// Locations are the user's saved locations (locations/LocationsContext).

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const APPEARANCE_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const SEVERITY_OPTIONS: { value: AlertSeverity; label: string }[] = [
  { value: 'extreme', label: 'Extreme' },
  { value: 'severe', label: 'Severe' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'minor', label: 'Minor' },
];

// e.g. 'severe' -> "Extreme and Severe alerts"
function describeSeverities(minimum: AlertSeverity): string {
  const included = SEVERITY_OPTIONS.filter(o => severityRank(o.value) <= severityRank(minimum)).map(o => o.label);
  if (included.length === SEVERITY_OPTIONS.length) return 'all alerts';
  if (included.length === 1) return `${included[0]} alerts only`;
  return `${included.slice(0, -1).join(', ')} and ${included[included.length - 1]} alerts`;
}

export function SettingsScreen({ navigation }: Props) {
  const { colors, scheme, preference, setPreference } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {
    settings,
    setEnabled,
    setMinimumSeverity,
    setChannel,
    setLocationEnabled,
    isLocationEnabled,
  } = useNotificationSettings();
  const { showCurrentLocation, setShowCurrentLocation } = useDashboardSettings();
  const user = getCurrentUser();
  // The sign-up name lives in the backend profile, not on the Firebase
  // account, so load it from there.
  const [displayName, setDisplayName] = useState<string | null>(null);
  useEffect(() => {
    fetchBackendUser()
      .then(profile => setDisplayName(profile.displayName || null))
      .catch(e => console.warn('Couldn’t load profile', e));
  }, []);

  // Name editing. Only offered once the profile has loaded — without one,
  // PUT /api/users/me would 404.
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);

  const startEditingName = () => {
    setNameDraft(displayName ?? '');
    setEditingName(true);
  };

  const saveName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed || trimmed === displayName) {
      setEditingName(false);
      return;
    }
    setSavingName(true);
    try {
      await updateBackendDisplayName(trimmed);
      setDisplayName(trimmed);
      setEditingName(false);
    } catch (e) {
      Alert.alert('Couldn’t change name', e instanceof Error ? e.message : String(e));
    } finally {
      setSavingName(false);
    }
  };
  const { locations } = useLocations();
  const notificationsOff = !settings.enabled;

  // Dark surfaces would hide the thumb, so use the light text color there.
  const switchColors = {
    // textMuted, not border, so an off switch is still visible (border is
    // only ~1.3:1 against the card).
    trackColor: { false: colors.textMuted, true: colors.accent },
    thumbColor: scheme === 'dark' ? colors.text : colors.surface,
  };

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You’ll need to sign in again to see your locations.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        // App.tsx's onAuthStateChanged swaps back to the login screen.
        onPress: () => signOut().catch(e => Alert.alert('Couldn’t sign out', String(e))),
      },
    ]);
  };

  return (
    // "handled" so Save/Cancel work on the first tap while the name
    // keyboard is open, instead of the tap just closing the keyboard.
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Chevron direction="left" color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
      </View>

      {/* ACCOUNT */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Account</Text>
        <View style={styles.card}>
          {editingName ? (
            <View style={styles.row}>
              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                onSubmitEditing={saveName}
                placeholder="Your name"
                placeholderTextColor={colors.textMuted}
                style={styles.nameInput}
                autoFocus
                editable={!savingName}
                returnKeyType="done"
                accessibilityLabel="Name"
              />
              <Pressable onPress={() => setEditingName(false)} disabled={savingName} accessibilityRole="button">
                <Text style={styles.rowAction}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveName} disabled={savingName || !nameDraft.trim()} accessibilityRole="button">
                <Text style={[styles.rowAction, styles.rowActionPrimary, (savingName || !nameDraft.trim()) && styles.disabled]}>
                  {savingName ? 'Saving…' : 'Save'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={startEditingName}
              disabled={displayName === null}
              style={styles.row}
              accessibilityRole="button"
              accessibilityLabel={`Name, ${displayName || 'not set'}${displayName !== null ? ', edit' : ''}`}
            >
              <Text style={styles.rowLabel}>Name</Text>
              <View style={styles.rowValueGroup}>
                <Text style={styles.rowValue} numberOfLines={1}>
                  {displayName || user?.displayName || '—'}
                </Text>
                {displayName !== null && <Text style={[styles.rowAction, styles.rowActionPrimary]}>Edit</Text>}
              </View>
            </Pressable>
          )}
          <View style={[styles.row, styles.rowDivider]}>
            <Text style={styles.rowLabel}>Email</Text>
            <Text style={styles.rowValue} numberOfLines={1}>
              {user?.email ?? 'Unknown account'}
            </Text>
          </View>
        </View>
      </View>

      {/* APPEARANCE */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Appearance</Text>
        <View style={styles.tabToggle}>
          {APPEARANCE_OPTIONS.map(option => {
            const selected = preference === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setPreference(option.value)}
                style={[styles.tabButton, selected && styles.tabButtonActive]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.tabButtonText, selected && styles.tabButtonTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* DASHBOARD */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Dashboard</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Show current location</Text>
              <Text style={styles.rowCaption}>Weather where you are, at the top of your locations</Text>
            </View>
            <Switch
              value={showCurrentLocation}
              onValueChange={setShowCurrentLocation}
              accessibilityLabel="Show current location"
              {...switchColors}
            />
          </View>
        </View>
      </View>

      {/* NOTIFICATIONS */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Notifications</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Weather alerts</Text>
              <Text style={styles.rowCaption}>Get notified when NWS issues an alert for your locations</Text>
            </View>
            <Switch
              value={settings.enabled}
              onValueChange={setEnabled}
              accessibilityLabel="Weather alerts"
              {...switchColors}
            />
          </View>
        </View>
      </View>

      <View style={[styles.section, notificationsOff && styles.disabled]} pointerEvents={notificationsOff ? 'none' : 'auto'}>
        <Text style={styles.sectionLabel}>Notify me for</Text>
        <View style={styles.tabToggle}>
          {SEVERITY_OPTIONS.map(option => {
            const selected = settings.minimumSeverity === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setMinimumSeverity(option.value)}
                style={[styles.tabButton, styles.severityButton, selected && styles.tabButtonActive]}
                accessibilityRole="radio"
                accessibilityState={{ selected, disabled: notificationsOff }}
              >
                <View style={[styles.dot, { backgroundColor: colors.severity[option.value] }]} />
                <Text style={[styles.tabButtonText, selected && styles.tabButtonTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.sectionCaption}>
          You’ll be notified for {describeSeverities(settings.minimumSeverity)}.
        </Text>
      </View>

      <View style={[styles.section, notificationsOff && styles.disabled]} pointerEvents={notificationsOff ? 'none' : 'auto'}>
        <Text style={styles.sectionLabel}>Send alerts by</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Push notification</Text>
            <Switch
              value={settings.channels.push}
              onValueChange={on => setChannel('push', on)}
              disabled={notificationsOff}
              accessibilityLabel="Push notifications"
              {...switchColors}
            />
          </View>
          <View style={[styles.row, styles.rowDivider]}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Email</Text>
              {!!user?.email && <Text style={styles.rowCaption} numberOfLines={1}>{user.email}</Text>}
            </View>
            <Switch
              value={settings.channels.email}
              onValueChange={on => setChannel('email', on)}
              disabled={notificationsOff}
              accessibilityLabel="Email notifications"
              {...switchColors}
            />
          </View>
        </View>
        {!settings.channels.push && !settings.channels.email && (
          <Text style={[styles.sectionCaption, styles.warningCaption]}>
            Turn on at least one to receive alerts.
          </Text>
        )}
      </View>

      <View style={[styles.section, notificationsOff && styles.disabled]} pointerEvents={notificationsOff ? 'none' : 'auto'}>
        <Text style={styles.sectionLabel}>Locations</Text>
        <View style={styles.card}>
          {locations.length === 0 && (
            <View style={styles.row}>
              <Text style={styles.rowCaption}>No saved locations yet.</Text>
            </View>
          )}
          {locations.map((location, index) => (
            <View key={location.id} style={[styles.row, index > 0 && styles.rowDivider]}>
              <Text style={styles.rowLabel}>{location.city}, {location.state}</Text>
              <Switch
                value={isLocationEnabled(location)}
                onValueChange={on => setLocationEnabled(location.id, on)}
                disabled={notificationsOff}
                accessibilityLabel={`Alerts for ${location.city}`}
                {...switchColors}
              />
            </View>
          ))}
        </View>
      </View>

      {/* ABOUT */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Version</Text>
            <Text style={styles.rowValue}>{appVersion}</Text>
          </View>
          <View style={[styles.row, styles.rowDivider]}>
            <Text style={styles.rowCaption}>Forecasts and alerts from the National Weather Service (weather.gov)</Text>
          </View>
        </View>
      </View>

      <Pressable
        onPress={handleSignOut}
        style={({ pressed }) => [styles.signOutButton, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backButton: {
    width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { ...typography.h1, color: colors.text },
  section: { gap: spacing.sm },
  sectionLabel: { ...typography.label, color: colors.textMuted },
  sectionCaption: { ...typography.caption, color: colors.textMuted },
  warningCaption: { color: colors.severity.severe },
  disabled: { opacity: 0.45 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 12,
    minHeight: 48,
  },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { ...typography.body, color: colors.text },
  rowValue: { ...typography.body, color: colors.textMuted, flexShrink: 1 },
  rowCaption: { ...typography.caption, color: colors.textMuted },
  rowValueGroup: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  rowAction: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.textMuted },
  rowActionPrimary: { color: colors.accent },
  nameInput: { ...typography.body, color: colors.text, flex: 1, paddingVertical: 0 },
  tabToggle: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 3, gap: 2 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.pill },
  severityButton: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
  tabButtonActive: { backgroundColor: colors.surface },
  tabButtonText: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.textMuted },
  tabButtonTextActive: { color: colors.text },
  dot: { width: 7, height: 7, borderRadius: radius.pill },
  signOutButton: {
    borderWidth: 1,
    borderColor: colors.severity.extreme,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  pressed: { opacity: 0.7 },
  signOutText: { ...typography.body, fontFamily: fonts.bold, color: colors.severity.extreme },
});
