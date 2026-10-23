import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { createBackendUser, signIn, signUp } from '../services/auth';

// SPRINT 2: replaces the temporary Firebase login screen. Auth calls are
// unchanged from that version (services/auth.ts) — sign up still creates the
// Firebase account first, then the Firestore user via the backend. On success
// App.tsx's onAuthStateChanged swaps this screen out for the dashboard, so
// there's no success message here, only errors.

type Mode = 'signIn' | 'signUp';

// Firebase errors come back as "[auth/code] long message" — map the common
// ones to something a user can act on.
const FRIENDLY_ERRORS: Record<string, string> = {
  'auth/invalid-email': 'That email address doesn’t look right.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/network-request-failed': 'Couldn’t reach the server. Check your connection.',
};

function friendlyError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code && FRIENDLY_ERRORS[code]) return FRIENDLY_ERRORS[code];
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

export function LoginScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [mode, setMode] = useState<Mode>('signIn');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === 'signUp';

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password || (isSignUp && !displayName.trim())) {
      setError(isSignUp ? 'Enter a display name, email and password.' : 'Enter your email and password.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      if (isSignUp) {
        await signUp(trimmedEmail, password);
        await createBackendUser(displayName.trim());
      } else {
        await signIn(trimmedEmail, password);
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Text style={styles.appName}>Partly Cloudy</Text>
          <Text style={styles.tagline}>Severe weather alerts for the places you care about.</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.tabToggle}>
            {(['signIn', 'signUp'] as const).map(tab => (
              <Pressable
                key={tab}
                onPress={() => switchMode(tab)}
                style={[styles.tabButton, mode === tab && styles.tabButtonActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === tab }}
              >
                <Text style={[styles.tabButtonText, mode === tab && styles.tabButtonTextActive]}>
                  {tab === 'signIn' ? 'Sign in' : 'Create account'}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Keyed on mode so switching tabs remounts the fields. Inserting
              Display Name above the existing fields could leave the EMAIL
              label at its old Sign in position on Android, drawn over the
              Display Name box. Values live in state, so nothing typed is lost. */}
          <View key={mode} style={styles.fields}>
            {isSignUp && (
              <View style={styles.field}>
                <Text style={styles.label}>DISPLAY NAME</Text>
                <TextInput
                  style={styles.input}
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="How you'll appear in the app"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoComplete="username"
                  textContentType="username"
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>PASSWORD</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder={isSignUp ? 'At least 6 characters' : 'Your password'}
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoComplete={isSignUp ? 'password-new' : 'password'}
                textContentType={isSignUp ? 'newPassword' : 'password'}
                onSubmitEditing={handleSubmit}
                returnKeyType="go"
              />
            </View>
          </View>

          {!!error && (
            <View style={styles.errorBox} accessibilityLiveRegion="polite">
              <View style={[styles.dot, { backgroundColor: colors.severity.extreme }]} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={({ pressed }) => [styles.primaryButton, (pressed || submitting) && styles.pressed]}
            accessibilityRole="button"
          >
            {submitting ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.primaryButtonText}>{isSignUp ? 'Create account' : 'Sign in'}</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.switchText}>
          {isSignUp ? 'Already have an account? ' : 'New to Partly Cloudy? '}
          <Text style={styles.switchLink} onPress={() => switchMode(isSignUp ? 'signIn' : 'signUp')}>
            {isSignUp ? 'Sign in' : 'Create an account'}
          </Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: spacing.md, gap: spacing.lg },
  brand: { alignItems: 'center', gap: spacing.xs },
  appName: { ...typography.brand, color: colors.text },
  tagline: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  tabToggle: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 3, gap: 2 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.pill },
  tabButtonActive: { backgroundColor: colors.surface },
  tabButtonText: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.textMuted },
  tabButtonTextActive: { color: colors.text },
  fields: { gap: spacing.md },
  field: { gap: 6 },
  label: { ...typography.label, color: colors.textMuted },
  input: {
    ...typography.body,
    color: colors.text,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  errorText: { ...typography.caption, color: colors.text, flex: 1, lineHeight: 17 },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  primaryButtonText: { ...typography.body, fontFamily: fonts.bold, color: colors.onAccent },
  switchText: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  switchLink: { color: colors.accent, fontFamily: fonts.semiBold },
});
