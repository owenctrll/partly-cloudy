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
import { SkyTintProvider, useClaimTintWhileMounted, useTheme, useThemedStyles } from '../theme/ThemeContext';
import { SkyBackdrop } from '../components/SkyBackdrop';
import { WeatherIcon } from '../components/WeatherIcon';
import { AlertLevelIcon } from '../components/AlertBadge';
import { tintForHour } from '../utils/skyTint';
import { sendPasswordReset, signIn, signUp } from '../services/auth';

// SPRINT 2: replaces the temporary Firebase login screen. Auth calls are
// unchanged from that version (services/auth.ts) — sign up still creates the
// Firebase account first, then the Firestore user via the backend. On success
// App.tsx's onAuthStateChanged swaps this screen out for the dashboard, so
// there's no success message here, only errors.
//
// There's no location to take a sky from before signing in, so the screen
// follows the clock instead: the day colors and a sun by day, navy and a
// moon at night.

// 'reset' is the forgot password view, reached from Sign in.
type Mode = 'signIn' | 'signUp' | 'reset';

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

type Field = 'displayName' | 'email' | 'password';

export function LoginScreen() {
  // Read once, so the screen doesn't change color under someone mid-typing.
  const [tint] = useState(() => tintForHour(new Date().getHours()));
  useClaimTintWhileMounted(tint);
  const { colors } = useTheme(tint);
  const styles = useThemedStyles(makeStyles, tint);
  const [focused, setFocused] = useState<Field | null>(null);
  const focusProps = (field: Field) => ({
    onFocus: () => setFocused(field),
    onBlur: () => setFocused(current => (current === field ? null : current)),
  });

  const [mode, setMode] = useState<Mode>('signIn');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // The address a reset link was sent to, shown until the email changes.
  const [resetSentTo, setResetSentTo] = useState('');

  const isSignUp = mode === 'signUp';
  const isReset = mode === 'reset';

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setResetSentTo('');
  };

  const changeEmail = (text: string) => {
    setEmail(text);
    setResetSentTo('');
  };

  const handleReset = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Enter the email you signed up with.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await sendPasswordReset(trimmedEmail);
      setResetSentTo(trimmedEmail);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (isReset) {
      await handleReset();
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password || (isSignUp && !displayName.trim())) {
      setError(isSignUp ? 'Enter a display name, email and password.' : 'Enter your email and password.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      if (isSignUp) {
        await signUp(trimmedEmail, password, displayName.trim());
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
    <SkyTintProvider tint={tint}>
    <View style={styles.screen}>
    <SkyBackdrop />
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <View accessible={false} importantForAccessibility="no-hide-descendants">
            <WeatherIcon condition={tint === 'day' ? 'partly-cloudy-day' : 'partly-cloudy-night'} size={88} animated />
          </View>
          <Text style={styles.appName} accessibilityRole="header">Partly Cloudy</Text>
          <Text style={styles.tagline}>Severe weather alerts for the places you care about.</Text>
        </View>

        <View style={styles.card}>
          {isReset ? (
            <View style={styles.resetIntro}>
              <Text style={styles.resetTitle} accessibilityRole="header">Reset your password</Text>
              <Text style={styles.resetHelp}>
                Enter the email you signed up with and we’ll send you a link to choose a new password.
              </Text>
            </View>
          ) : (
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
          )}

          {/* Keyed on mode so switching tabs remounts the fields. Inserting
              Display Name above the existing fields could leave the EMAIL
              label at its old Sign in position on Android, drawn over the
              Display Name box. Values live in state, so nothing typed is lost. */}
          <View key={mode} style={styles.fields}>
            {isSignUp && (
              <View style={styles.field}>
                <Text style={styles.label}>Display name</Text>
                <TextInput
                  style={[styles.input, focused === 'displayName' && styles.inputFocused]}
                  {...focusProps('displayName')}
                  accessibilityLabel="Display name"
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
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={[styles.input, focused === 'email' && styles.inputFocused]}
                {...focusProps('email')}
                accessibilityLabel="Email"
                value={email}
                onChangeText={changeEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                {...(isReset ? { onSubmitEditing: handleSubmit, returnKeyType: 'send' as const } : {})}
              />
            </View>

            {!isReset && (
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={[styles.input, focused === 'password' && styles.inputFocused]}
                {...focusProps('password')}
                accessibilityLabel="Password"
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
              {!isSignUp && (
                <Pressable
                  onPress={() => switchMode('reset')}
                  style={styles.forgotButton}
                  accessibilityRole="button"
                  hitSlop={4}
                >
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </Pressable>
              )}
            </View>
            )}
          </View>

          {!!resetSentTo && (
            <View style={styles.noticeBox} accessibilityLiveRegion="polite">
              <Text style={styles.noticeText}>
                If there’s an account for {resetSentTo}, a reset link is on its way. It can take a few minutes, so check your spam folder too.
              </Text>
            </View>
          )}

          {!!error && (
            <View style={styles.errorBox} accessibilityLiveRegion="polite">
              <AlertLevelIcon level="aware" color={colors.severity.extreme} size={18} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={({ pressed }) => [styles.primaryButton, (pressed || submitting) && styles.pressed]}
            accessibilityRole="button"
            accessibilityState={{ busy: submitting, disabled: submitting }}
          >
            {submitting ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.primaryButtonText}>
                {isReset ? (resetSentTo ? 'Send again' : 'Send reset link') : isSignUp ? 'Create account' : 'Sign in'}
              </Text>
            )}
          </Pressable>
        </View>

        {isReset ? (
          <Pressable
            onPress={() => switchMode('signIn')}
            style={styles.backButton}
            accessibilityRole="button"
          >
            <Text style={[styles.switchText, styles.switchLink]}>Back to sign in</Text>
          </Pressable>
        ) : (
        <Text style={styles.switchText}>
          {isSignUp ? 'Already have an account? ' : 'New to Partly Cloudy? '}
          <Text style={styles.switchLink} onPress={() => switchMode(isSignUp ? 'signIn' : 'signUp')}>
            {isSignUp ? 'Sign in' : 'Create an account'}
          </Text>
        </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
    </View>
    </SkyTintProvider>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // Clear, so the backdrop behind it shows.
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: spacing.md, gap: spacing.lg },
  brand: { alignItems: 'center', gap: spacing.xs },
  // The wide face the big temperatures use, so the name matches them.
  appName: { ...typography.brand, fontFamily: fonts.temperature, fontSize: 30, letterSpacing: -0.5, color: colors.text },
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
  tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: radius.pill },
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
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: 50,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
  },
  inputFocused: { borderColor: colors.accent },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  // Same shape as the error box; the words alone say it worked.
  noticeBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  noticeText: { ...typography.bodySmall, color: colors.text, lineHeight: 18 },
  resetIntro: { gap: spacing.xs },
  resetTitle: { ...typography.heading, color: colors.text },
  resetHelp: { ...typography.bodySmall, color: colors.textMuted, lineHeight: 18 },
  // A full-size target, though the words are small and sit at the right.
  forgotButton: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  forgotText: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.accent },
  backButton: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  errorText: { ...typography.bodySmall, color: colors.text, flex: 1, lineHeight: 18 },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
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
