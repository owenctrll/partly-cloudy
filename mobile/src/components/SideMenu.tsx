import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing, typography, ThemeColors } from '../constants/theme';
import { ThemePreference, useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getCurrentUser, signOut } from '../services/auth';

// Slide-in menu opened from the dashboard header. Built on Modal + Animated
// rather than @react-navigation/drawer so it doesn't need gesture-handler /
// reanimated (native deps + rebuild) for three rows of content.

interface Props {
  visible: boolean;
  onClose: () => void;
}

const APPEARANCE_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const ANIMATION_MS = 220;

export function SideMenu({ visible, onClose }: Props) {
  const { preference, setPreference } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const panelWidth = Math.min(screenWidth * 0.8, 320);

  // Keep the Modal mounted until the close animation finishes.
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: ANIMATION_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, progress]);

  const user = getCurrentUser();

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You’ll need to sign in again to see your locations.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        // App.tsx's onAuthStateChanged swaps back to the login screen.
        onPress: () => {
          onClose();
          signOut().catch(e => Alert.alert('Couldn’t sign out', String(e)));
        },
      },
    ]);
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>

      <Animated.View
        style={[
          styles.panel,
          {
            width: panelWidth,
            paddingTop: insets.top + spacing.md,
            paddingBottom: insets.bottom + spacing.md,
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-panelWidth, 0] }) },
            ],
          },
        ]}
        accessibilityViewIsModal
      >
        <Text style={styles.appName}>Partly Cloudy</Text>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SIGNED IN AS</Text>
          {!!user?.displayName && <Text style={styles.userName}>{user.displayName}</Text>}
          <Text style={styles.userEmail} numberOfLines={1}>
            {user?.email ?? 'Unknown account'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>APPEARANCE</Text>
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

        <Pressable
          onPress={handleSignOut}
          style={({ pressed }) => [styles.signOutButton, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.background,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingHorizontal: spacing.md,
    gap: spacing.lg,
  },
  appName: { ...typography.h2, color: colors.text },
  section: { gap: spacing.xs },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: colors.textMuted },
  userName: { ...typography.body, fontWeight: '600', color: colors.text },
  userEmail: { ...typography.body, color: colors.textMuted },
  tabToggle: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: 20, padding: 3, gap: 2 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 17 },
  tabButtonActive: { backgroundColor: colors.surface },
  tabButtonText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  tabButtonTextActive: { color: colors.text },
  signOutButton: {
    marginTop: 'auto',
    borderWidth: 1,
    borderColor: colors.severity.extreme,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  pressed: { opacity: 0.7 },
  signOutText: { ...typography.body, fontWeight: '700', color: colors.severity.extreme },
});
