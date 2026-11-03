import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { fonts, radius, scrim, spacing, typography, ThemeColors } from '../constants/theme';
import { AlertLevelIcon } from './AlertBadge';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { deleteAccountErrorMessage } from '../services/auth';

// The last step before an account is deleted. It's a form rather than an
// Alert because Firebase needs the password again, and Android's Alert can't
// hold a text field.

interface Props {
  onCancel: () => void;
  // Rejects if the account couldn't be deleted, and the form shows why.
  onConfirm: (password: string) => Promise<void>;
}

export function DeleteAccountModal({ onCancel, onConfirm }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const canSubmit = password.length > 0 && !deleting;

  const handleConfirm = async () => {
    if (!canSubmit) return;
    setError('');
    setDeleting(true);
    try {
      // On success the signed-in screens unmount, so the form just goes away.
      await onConfirm(password);
    } catch (e) {
      console.warn('Couldn’t delete account', e);
      setError(deleteAccountErrorMessage(e));
      setDeleting(false);
    }
  };

  // Once the delete has started, leaving wouldn't stop it.
  const handleCancel = () => {
    if (!deleting) onCancel();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={handleCancel} statusBarTranslucent navigationBarTranslucent>
      {/* The keyboard doesn't resize a modal, and would cover the buttons. */}
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
      <ScrollView
        contentContainerStyle={styles.backdropContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">Delete your account?</Text>
          <Text style={styles.body}>
            This permanently deletes your account, saved locations and notification settings. You can’t undo this.
          </Text>

          <View style={styles.field}>
            <Text style={styles.label}>Enter your password to confirm</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={handleConfirm}
              editable={!deleting}
              placeholder="Your password"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
            />
          </View>

          {!!error && (
            <View style={styles.errorBox} accessibilityLiveRegion="polite">
              <AlertLevelIcon level="aware" color={colors.severity.extreme} size={18} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.buttons}>
            <Pressable
              onPress={handleCancel}
              disabled={deleting}
              style={({ pressed }) => [styles.button, styles.cancelButton, (pressed || deleting) && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ disabled: deleting }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              disabled={!canSubmit}
              style={({ pressed }) => [styles.button, styles.deleteButton, (pressed || !canSubmit) && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Delete account"
              accessibilityState={{ disabled: !canSubmit, busy: deleting }}
            >
              {deleting ? (
                <ActivityIndicator color={colors.severity.extreme} />
              ) : (
                <Text style={styles.deleteText}>Delete account</Text>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: scrim },
  backdropContent: { flexGrow: 1, justifyContent: 'center', padding: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { ...typography.h2, color: colors.text },
  body: { ...typography.body, color: colors.text, lineHeight: 21 },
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
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  errorText: { ...typography.bodySmall, color: colors.text, flex: 1, lineHeight: 18 },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  button: { flex: 1, minHeight: 48, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  cancelButton: { borderWidth: 1.5, borderColor: colors.textMuted },
  deleteButton: { borderWidth: 1.5, borderColor: colors.severity.extreme },
  pressed: { opacity: 0.7 },
  cancelText: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
  deleteText: { ...typography.body, fontFamily: fonts.bold, color: colors.severity.extreme },
});
