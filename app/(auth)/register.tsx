import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import InputField from '../../components/ui/InputField';
import { signUp } from '../../services/auth';
import {
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirm,
} from '../../lib/validation';
import { colors, radius, spacing } from '../../constants/theme';

export default function Register() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({});
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  // Validated on every keystroke, but only SHOWN once a field has been
  // visited — flagging "enter your name" before the user has typed anything
  // is noise, not help.
  const checks = useMemo(
    () => ({
      fullName: validateName(fullName),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: validatePasswordConfirm(password, confirm),
    }),
    [fullName, email, password, confirm]
  );

  const errorFor = (key) => (touched[key] && !checks[key].ok ? checks[key].message : null);
  const markTouched = (key) => setTouched((prev) => ({ ...prev, [key]: true }));

  const onSubmit = async () => {
    setError(null);
    setNotice(null);

    // Reveal every problem at once rather than one per tap.
    setTouched({ fullName: true, email: true, password: true, confirm: true });

    const firstBad = ['fullName', 'email', 'password', 'confirm'].find((key) => !checks[key].ok);
    if (firstBad) {
      setError(checks[firstBad].message);
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await signUp(
      checks.email.value,
      checks.password.value,
      checks.fullName.value
    );
    setLoading(false);

    if (signUpError) {
      const message = /already registered|already exists/i.test(signUpError.message)
        ? 'That email already has an account. Try signing in instead.'
        : signUpError.message;
      setError(message);
      return;
    }

    if (!data?.session) {
      setNotice('Check your inbox to confirm your email, then sign in.');
      return;
    }

    router.replace('/profile-setup');
  };

  const passwordToggle = (
    <Pressable
      onPress={() => setShowPassword((prev) => !prev)}
      hitSlop={12}
      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
    >
      <Ionicons
        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
        size={20}
        color={colors.textMuted}
      />
    </Pressable>
  );

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text variant="title" style={styles.title}>
              Create account
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.sub}>
              Tasks, lists and notes — all in one place.
            </Text>
          </View>

          <View style={styles.form}>
            <InputField
              label="Name"
              icon="person-outline"
              placeholder="Juan Dela Cruz"
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              returnKeyType="next"
              value={fullName}
              onChangeText={setFullName}
              onBlur={() => markTouched('fullName')}
              error={errorFor('fullName')}
            />

            <InputField
              label="Email"
              icon="mail-outline"
              placeholder="juan@example.ph"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              value={email}
              onChangeText={setEmail}
              onBlur={() => markTouched('email')}
              error={errorFor('email')}
            />

            <InputField
              label="Password"
              icon="lock-closed-outline"
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password-new"
              textContentType="newPassword"
              returnKeyType="next"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              onBlur={() => markTouched('password')}
              error={errorFor('password')}
              trailing={passwordToggle}
            />

            <InputField
              label="Confirm password"
              icon="shield-checkmark-outline"
              placeholder="Type it again"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              returnKeyType="go"
              secureTextEntry={!showPassword}
              value={confirm}
              onChangeText={setConfirm}
              onBlur={() => markTouched('confirm')}
              onSubmitEditing={onSubmit}
              error={errorFor('confirm')}
            />

            {error ? (
              <View style={styles.banner}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text variant="caption" color={colors.danger} style={styles.bannerText}>
                  {error}
                </Text>
              </View>
            ) : null}

            {notice ? (
              <View style={[styles.banner, styles.bannerSuccess]}>
                <Ionicons name="mail-unread-outline" size={18} color={colors.success} />
                <Text variant="caption" color={colors.success} style={styles.bannerText}>
                  {notice}
                </Text>
              </View>
            ) : null}

            <Button
              label="Create account"
              onPress={onSubmit}
              loading={loading}
              style={styles.submit}
            />

            <View style={styles.footer}>
              <Text variant="caption" color={colors.textMuted}>
                Already registered?{' '}
              </Text>
              <Link href="/login">
                <Text variant="caption" style={styles.link}>
                  Sign in
                </Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    // Centre the whole form vertically on a tall screen.
    justifyContent: 'center',
    paddingBottom: spacing.xl,
  },
  header: {
    alignItems: 'center',
    width: '100%',
    // Cap the width so the form stays readable on a tablet or in a browser.
    maxWidth: 420,
    alignSelf: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  sub: {
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  form: {
    marginTop: spacing.sm,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  bannerSuccess: {
    backgroundColor: 'rgba(34,197,94,0.12)',
  },
  bannerText: {
    flex: 1,
  },
  submit: {
    marginTop: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  link: {
    color: colors.accent,
    fontWeight: '600',
  },
});