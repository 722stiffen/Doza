import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { signUp } from '../../services/auth';
import { colors, radius, spacing } from '../../constants/theme';

export default function Register() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);
    setNotice(null);

    if (!fullName || !email || !password) {
      setError('Fill in every field.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await signUp(email.trim(), password, fullName.trim());
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (!data?.session) {
      setNotice('Check your inbox to confirm your email, then sign in.');
      return;
    }

    router.replace('/profile-setup');
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text variant="heading">Create your account</Text>
          <Text variant="body" color={colors.textMuted} style={styles.sub}>
            KAYA keeps your tasks, lists and notes in one place.
          </Text>
        </View>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Full name"
            placeholderTextColor={colors.textMuted}
            autoComplete="name"
            value={fullName}
            onChangeText={setFullName}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          {error ? (
            <Text variant="caption" color={colors.danger} style={styles.error}>
              {error}
            </Text>
          ) : null}
          {notice ? (
            <Text variant="caption" color={colors.success} style={styles.error}>
              {notice}
            </Text>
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
              <Text variant="caption" color={colors.accent}>
                Sign in
              </Text>
            </Link>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    marginTop: spacing.xxl,
  },
  sub: {
    marginTop: spacing.sm,
  },
  form: {
    marginTop: spacing.xl,
  },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  error: {
    marginBottom: spacing.sm,
  },
  submit: {
    marginTop: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
});