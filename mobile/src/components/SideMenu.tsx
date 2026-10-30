import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { Chevron } from './Chevron';
import { WeatherIcon } from './WeatherIcon';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getCurrentUser, signOut } from '../services/auth';

// Slide-in menu opened from the dashboard header. Built on Modal + Animated
// rather than @react-navigation/drawer so it doesn't need gesture-handler /
// reanimated (native deps + rebuild) for three rows of content.
//
// It opens over the dashboard and inside its sky tint, so its colors match
// the screen behind it. The brand mark is the login screen's, held still.

interface Props {
  visible: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}

const ANIMATION_MS = 220;

export function SideMenu({ visible, onClose, onOpenSettings }: Props) {
  const { colors, tint } = useTheme();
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
        <View style={styles.brand}>
          <View accessible={false} importantForAccessibility="no-hide-descendants">
            <WeatherIcon condition={tint === 'night' ? 'partly-cloudy-night' : 'partly-cloudy-day'} size={40} />
          </View>
          <Text style={styles.appName} accessibilityRole="header">Partly Cloudy</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Signed in as</Text>
          {!!user?.displayName && <Text style={styles.userName}>{user.displayName}</Text>}
          <Text style={styles.userEmail} numberOfLines={1}>
            {user?.email ?? 'Unknown account'}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            onClose();
            onOpenSettings();
          }}
          style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.menuRowText}>Settings</Text>
          <Chevron direction="right" color={colors.textMuted} size={8} />
        </Pressable>

        <Text style={styles.credit}>Forecasts and alerts from the National Weather Service.</Text>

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
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // The wide face of the big temperatures, as on the login screen.
  appName: { ...typography.h2, fontFamily: fonts.temperature, fontSize: 20, letterSpacing: -0.3, color: colors.text },
  section: { gap: spacing.xs },
  sectionLabel: { ...typography.label, color: colors.textMuted },
  userName: { ...typography.h2, fontSize: 17, color: colors.text },
  userEmail: { ...typography.body, color: colors.textMuted },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 52,
  },
  menuRowText: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
  // Pushes the credit and Sign out to the bottom of the panel.
  credit: { ...typography.caption, color: colors.textMuted, marginTop: 'auto', marginBottom: -spacing.sm },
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
});
