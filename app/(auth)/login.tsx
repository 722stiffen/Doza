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
import { signIn } from '../../services/auth';
import { validateEmail } from '../../lib/validation';
import { colors, radius, spacing } from '../../constants/theme';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Only the email format is checked here. The password rules belong to
  // signing up — enforcing them at sign-in would lock out accounts created
  // before those rules existed.
  const checks = useMemo(
    () => ({
      email: validateEmail(email),
      password: password
        ? { ok: true, value: password, message: '' }
        : { ok: false, value: '', message: 'Enter your password.' },
    }),
    [email, password]
  );

  const errorFor = (key) => (touched[key] && !checks[key].ok ? checks[key].message : null);
  const markTouched = (key) => setTouched((prev) => ({ ...prev, [key]: true }));

  const onSubmit = async () => {
    setError(null);
    setTouched({ email: true, password: true });

    const firstBad = ['email', 'password'].find((key) => !checks[key].ok);
    if (firstBad) {
      setError(checks[firstBad].message);
      return;
    }

    setLoading(true);
    const { error: signInError } = await signIn(checks.email.value, checks.password.value);
    setLoading(false);

    if (signInError) {
      // "Invalid login credentials" is accurate but unfriendly.
      const message = /invalid login/i.test(signInError.message)
        ? 'That email or password is not right.'
        : signInError.message;
      setError(message);
      return;
    }

    router.replace('/(tabs)');
  };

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
              Welcome back
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.sub}>
              Sign in to pick up where you left off.
            </Text>
          </View>

          <View style={styles.form}>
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
              placeholder="Your password"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              onBlur={() => markTouched('password')}
              onSubmitEditing={onSubmit}
              error={errorFor('password')}
              trailing={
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
              }
            />

            {error ? (
              <View style={styles.banner}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text variant="caption" color={colors.danger} style={styles.bannerText}>
                  {error}
                </Text>
              </View>
            ) : null}

            <Button
              label="Sign in"
              onPress={onSubmit}
              loading={loading}
              style={styles.submit}
            />

            <View style={styles.footer}>
              <Text variant="caption" color={colors.textMuted}>
                No account?{' '}
              </Text>
              <Link href="/register">
                <Text variant="caption" style={styles.link}>
                  Create one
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