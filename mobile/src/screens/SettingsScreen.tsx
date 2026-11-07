import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { Chevron } from '../components/Chevron';
import { AlertLevelIcon } from '../components/AlertBadge';
import { SkyBackdrop } from '../components/SkyBackdrop';
import { DeleteAccountModal } from '../components/DeleteAccountModal';
import { notificationsAllowed } from '../services/pushNotifications';
import { removeStored, STORAGE_KEYS } from '../services/storage';
import { SkyTintProvider, ThemePreference, useClaimScreenTint, useTheme, useThemedStyles } from '../theme/ThemeContext';
import { useNotificationSettings } from '../settings/NotificationSettingsContext';
import { useDashboardSettings } from '../settings/DashboardSettingsContext';
import { deleteAccount, fetchBackendUser, getCurrentUser, signOut, updateBackendDisplayName } from '../services/auth';
import type { AlertLevel } from '../utils/alertLevel';
import { useLocations } from '../locations/LocationsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { version as appVersion } from '../../package.json';
// useFocusEffect runs code when this screen becomes active.
import { useFocusEffect } from '@react-navigation/native';

// Settings screen for account, appearance, dashboard, and notifications.
//
// Notification preferences and favorite locations are saved in Firestore
// through NotificationSettingsContext. Dashboard display preferences remain
// stored on this device.
//
// The screen keeps the dashboard's sky tint (passed in the route). Alerts
// are chosen by level, the same Take action / Be prepared / Be aware the
// badges show, so the setting matches what people see on the dashboard.

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const APPEARANCE_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// Each choice includes every level above it, so the icons show which
// alerts it covers.
const NOTIFY_OPTIONS: { value: AlertLevel; label: string; detail: string; levels: AlertLevel[] }[] = [
  { value: 'act', label: 'Take action only', detail: 'Warnings: danger now or soon.', levels: ['act'] },
  {
    value: 'prepare',
    label: 'Take action and Be prepared',
    detail: 'Warnings and watches. Advisories stay quiet.',
    levels: ['act', 'prepare'],
  },
  { value: 'aware', label: 'All alerts', detail: 'Also advisories and statements.', levels: ['act', 'prepare', 'aware'] },
];

export function SettingsScreen({ navigation, route }: Props) {
  const tint = route.params?.tint ?? 'cloudy';
  useClaimScreenTint(tint);
  const { colors, scheme, preference, setPreference } = useTheme(tint);
  const styles = useThemedStyles(makeStyles, tint);
  const {
    settings,
    loading: loadingNotifications,
    saving: savingNotifications,
    dirty: notificationsDirty,
    saveError: notificationError,
    loadSettings,
    saveSettings,
    setEnabled,
    setFavoritesOnly,
    setNotifyFor,
    setChannel,
    setLocationEnabled,
    isLocationEnabled,
  } = useNotificationSettings();
  const { showCurrentLocation, setShowCurrentLocation } = useDashboardSettings();
  const [deletingAccount, setDeletingAccount] = useState(false);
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

  // Keep the latest context functions available to navigation and app-state
  // listeners without having to recreate those listeners on every render.
  const loadSettingsRef = useRef(loadSettings);
  const saveSettingsRef = useRef(saveSettings);

  // Update the refs whenever the context provides new function references.
  useEffect(() => {
    loadSettingsRef.current = loadSettings;
    saveSettingsRef.current = saveSettings;
  }, [loadSettings, saveSettings]);

  // Load preferences whenever the user opens the Settings screen.
  // useFocusEffect runs on screen focus, including when returning to Settings.
  useFocusEffect(
    useCallback(() => {
      loadSettingsRef.current();
    }, []),
  );

  // Track whether a navigation action is already waiting for a save.
  const leavingRef = useRef(false);

  // Save preferences before allowing the user to leave Settings.
  // This catches both the custom Back button and Android hardware Back.
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      // Allow navigation if there are no unsaved changes or a save
      // has already completed and navigation is being continued.
      if (!notificationsDirty || leavingRef.current) {
        return;
      }

      // Pause navigation until the save request finishes.
      event.preventDefault();
      leavingRef.current = true;

      saveSettingsRef.current().then(saved => {
        if (saved) {
          // Continue with the original Back/navigation action.
          navigation.dispatch(event.data.action);
        } else {
          // Keep the user on Settings so their changes can be retried.
          leavingRef.current = false;

          Alert.alert(
            'Couldn’t save notification settings',
            'Your changes are still here. Please try saving again before leaving.',
          );
        }
      });
    });

    return unsubscribe;
  }, [navigation, notificationsDirty]);

  // Attempt to save notification changes when the app moves
  // from the foreground into the background.
  useEffect(() => {
    let previousState = AppState.currentState;

    const subscription = AppState.addEventListener('change', nextState => {
      const goingToBackground =
        previousState === 'active' &&
        (nextState === 'inactive' || nextState === 'background');

      if (goingToBackground) {
        saveSettingsRef.current();
      }

      previousState = nextState;
    });

    return () => subscription.remove();
  }, []);

  // The switches below only say what the person wants. The phone can still be
  // blocking this app's notifications, and for an alerts app that has to be
  // visible. Rechecked on return from system settings, where it gets changed.
  const [phoneAllowsNotifications, setPhoneAllowsNotifications] = useState(true);
  const checkPhoneAllowsNotifications = useCallback(() => {
    notificationsAllowed()
      .then(setPhoneAllowsNotifications)
      .catch(e => console.warn('Couldn’t check notification permission', e));
  }, []);
  useFocusEffect(checkPhoneAllowsNotifications);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') checkPhoneAllowsNotifications();
    });
    return () => subscription.remove();
  }, [checkPhoneAllowsNotifications]);

  const notificationsOff = !settings.enabled;

  // Dark surfaces would hide the thumb, so use the light text color there.
  const switchColors = {
    // textMuted, not border, so an off switch is still visible (border is
    // only ~1.3:1 against the card).
    trackColor: { false: colors.textMuted, true: colors.accent },
    thumbColor: scheme === 'dark' ? colors.text : colors.surface,
  };
  // While notifications are off, the choices under them are faded. Fading a
  // Switch makes its thumb see-through, so the track shows through it;
  // instead, disabled switches get solid, muted colors and only the text
  // and icons around them fade.
  const dim = notificationsOff ? styles.disabled : undefined;
  const choiceSwitchColors = notificationsOff
    ? { trackColor: { false: colors.surfaceAlt, true: colors.accentSoft }, thumbColor: colors.textMuted }
    : switchColors;

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You’ll need to sign in again to see your locations.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          try {
            // Save notification preferences before signing out.
            const saved = await saveSettingsRef.current();

            if (!saved) {
              Alert.alert(
                'Couldn’t save notification settings',
                'Your changes could not be saved. You are still signed in. Please try again.',
              );
              return;
            }

            // Only sign out after the save succeeds.
            await signOut();
          } catch (e) {
            Alert.alert('Couldn’t sign out', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);
  };

  const handleDeleteAccount = async (password: string) => {
    await deleteAccount(password);
    // Notification preferences and favorites are stored in Firestore
    // and are removed through the backend account-deletion process.
    // Theme and location choices stay because they belong to the device.
    await removeStored(STORAGE_KEYS.notifications);
  };

  return (
    // "handled" so Save/Cancel work on the first tap while the name
    // keyboard is open, instead of the tap just closing the keyboard.
    <SkyTintProvider tint={tint}>
    <View style={styles.screen}>
    <SkyBackdrop />
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
        <Text style={styles.title} accessibilityRole="header">Settings</Text>
      </View>

      {/* ACCOUNT */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel} accessibilityRole="header">Account</Text>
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
              <Pressable onPress={() => setEditingName(false)} disabled={savingName} style={styles.rowActionButton} accessibilityRole="button">
                <Text style={styles.rowAction}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={saveName}
                disabled={savingName || !nameDraft.trim()}
                style={styles.rowActionButton}
                accessibilityRole="button"
                accessibilityState={{ disabled: savingName || !nameDraft.trim(), busy: savingName }}
              >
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
        <Text style={styles.sectionLabel} accessibilityRole="header">Appearance</Text>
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
        <Text style={styles.sectionLabel} accessibilityRole="header">Dashboard</Text>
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
        <Text style={styles.sectionLabel} accessibilityRole="header">Notifications</Text>
        
        {/* Show the status of notification preferences retrieved or saved
          through the backend. These messages do not affect other settings. */}
        {loadingNotifications && (
          <Text style={styles.sectionCaption}>
            Loading notification preferences…
          </Text>
        )}

        {savingNotifications && (
          <Text style={styles.sectionCaption}>
            Saving notification preferences…
          </Text>
        )}

        {notificationsDirty && !savingNotifications && (
          <Text style={styles.sectionCaption}>
            Changes will be saved when you leave Settings.
          </Text>
        )}

        {notificationError && (
          <Text style={[styles.sectionCaption, styles.warningCaption]}>
            {notificationError}
          </Text>
        )}
        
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
        {notificationsOff && (
          <Text style={styles.sectionCaption}>Turn on weather alerts to choose the rest.</Text>
        )}

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[styles.rowLabel, dim]}>
                Favorited locations only
              </Text>
              <Text style={[styles.rowCaption, dim]}>
                Receive alerts only for locations you've favorited.
              </Text>
            </View>
            <Switch
              value={settings.favoritesOnly}
              onValueChange={setFavoritesOnly}
              disabled={notificationsOff}
              accessibilityLabel="Favorited locations only"
              {...choiceSwitchColors}
            />
          </View>
        </View>
        {settings.enabled &&
          settings.favoritesOnly &&
          settings.favorites.length === 0 && (
          <Text style={[styles.sectionCaption, styles.warningCaption]}>
            You haven't favorited any locations yet. No weather alerts will be sent until you favorite at least one location.
          </Text>
        )}
      </View>

      <View style={styles.subsection} pointerEvents={notificationsOff ? 'none' : 'auto'}>
        <Text style={[styles.subLabel, dim]}>Notify me for</Text>
        <View style={styles.card} accessibilityRole="radiogroup">
          {NOTIFY_OPTIONS.map((option, index) => {
            const selected = settings.notifyFor === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setNotifyFor(option.value)}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.pressed]}
                accessibilityRole="radio"
                accessibilityState={{ selected, checked: selected, disabled: notificationsOff }}
                accessibilityLabel={`${option.label}. ${option.detail}`}
              >
                <View style={[styles.levelIcons, dim]}>
                  {option.levels.map(level => (
                    <AlertLevelIcon key={level} level={level} color={colors.text} cutout={colors.surface} size={16} />
                  ))}
                </View>
                <View style={[styles.rowText, dim]}>
                  <Text style={styles.rowLabel}>{option.label}</Text>
                  <Text style={styles.rowCaption}>{option.detail}</Text>
                </View>
                <View style={[styles.radio, selected && styles.radioOn, dim]}>
                  {selected && <View style={styles.radioDot} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.subsection} pointerEvents={notificationsOff ? 'none' : 'auto'}>
        <Text style={[styles.subLabel, dim]}>Send alerts by</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, dim]}>Push notification</Text>
            <Switch
              value={settings.channels.push}
              onValueChange={on => setChannel('push', on)}
              disabled={notificationsOff}
              accessibilityLabel="Push notifications"
              {...choiceSwitchColors}
            />
          </View>
          {settings.enabled && settings.channels.push && !phoneAllowsNotifications && (
            <View style={[styles.row, styles.rowDivider]}>
              <Text style={[styles.rowCaption, styles.rowText]}>
                Your phone is blocking notifications from this app, so push alerts won’t reach you.
              </Text>
              <Pressable
                onPress={() => Linking.openSettings()}
                style={styles.rowActionButton}
                accessibilityRole="button"
                accessibilityLabel="Allow notifications in your phone’s settings"
              >
                <Text style={[styles.rowAction, styles.rowActionPrimary]}>Allow</Text>
              </Pressable>
            </View>
          )}
          <View style={[styles.row, styles.rowDivider]}>
            <View style={[styles.rowText, dim]}>
              <Text style={styles.rowLabel}>Email</Text>
              {!!user?.email && <Text style={styles.rowCaption} numberOfLines={1}>{user.email}</Text>}
            </View>
            <Switch
              value={settings.channels.email}
              onValueChange={on => setChannel('email', on)}
              disabled={notificationsOff}
              accessibilityLabel="Email notifications"
              {...choiceSwitchColors}
            />
          </View>
        </View>
        {!settings.channels.push && !settings.channels.email && (
          <Text style={[styles.sectionCaption, styles.warningCaption, dim]}>
            Turn on at least one to receive alerts.
          </Text>
        )}
      </View>

      <View style={styles.subsection} pointerEvents={notificationsOff ? 'none' : 'auto'}>
        <Text style={[styles.subLabel, dim]}>Alerts for these places</Text>
        <View style={styles.card}>
          {locations.length === 0 && (
            <View style={styles.row}>
              <Text style={[styles.rowCaption, dim]}>No saved locations yet.</Text>
            </View>
          )}
          {locations.map((location, index) => (
            <View key={location.id} style={[styles.row, index > 0 && styles.rowDivider]}>
              <Text style={[styles.rowLabel, dim]}>{location.city}, {location.state}</Text>
              <Switch
                value={isLocationEnabled(location)}
                onValueChange={on => setLocationEnabled(location.id, on)}
                disabled={notificationsOff}
                accessibilityLabel={`Alerts for ${location.city}`}
                {...choiceSwitchColors}
              />
            </View>
          ))}
        </View>
      </View>

      {/* ABOUT */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel} accessibilityRole="header">About</Text>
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

      {/* Quieter than Sign out, so the permanent choice isn't the obvious one. */}
      <Pressable
        onPress={() => setDeletingAccount(true)}
        style={({ pressed }) => [styles.deleteAccountButton, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.deleteAccountText}>Delete account</Text>
      </Pressable>
    </ScrollView>
    {deletingAccount && (
      <DeleteAccountModal onCancel={() => setDeletingAccount(false)} onConfirm={handleDeleteAccount} />
    )}
    </View>
    </SkyTintProvider>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backButton: {
    width: 36, height: 36, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { ...typography.h1, color: colors.text, flex: 1 },
  section: { gap: spacing.sm },
  // Notifications' parts sit closer under its heading than the next section.
  subsection: { gap: spacing.sm, marginTop: -spacing.sm },
  sectionLabel: { ...typography.heading, color: colors.accentLarge },
  subLabel: { ...typography.label, fontSize: 14, color: colors.text },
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
  rowActionButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  rowAction: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.textMuted },
  rowActionPrimary: { color: colors.accent },
  nameInput: { ...typography.body, color: colors.text, flex: 1, paddingVertical: 0 },
  tabToggle: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 3, gap: 2 },
  tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: radius.pill },
  tabButtonActive: { backgroundColor: colors.surface },
  tabButtonText: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.textMuted },
  tabButtonTextActive: { color: colors.text },
  // Fixed width so the labels line up whether a row shows one icon or three.
  levelIcons: { width: 56, flexDirection: 'row', gap: 4 },
  radio: {
    width: 22, height: 22, borderRadius: radius.pill,
    borderWidth: 2, borderColor: colors.textMuted,
    alignItems: 'center', justifyContent: 'center',
  },
  radioOn: { borderColor: colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.accent },
  signOutButton: {
    borderWidth: 1.5,
    borderColor: colors.severity.extreme,
    borderRadius: radius.md,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: { opacity: 0.7 },
  signOutText: { ...typography.body, fontFamily: fonts.bold, color: colors.severity.extreme },
  deleteAccountButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: -spacing.sm },
  deleteAccountText: { ...typography.body, fontFamily: fonts.semiBold, color: colors.severity.extreme },
});
