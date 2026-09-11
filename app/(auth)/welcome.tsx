import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { colors, spacing } from '../../constants/theme';

export default function Welcome() {
  const router = useRouter();

  return (
    <Screen style={styles.container}>
      <View style={styles.hero}>
        <Text variant="title" style={styles.brand}>
          Doza
        </Text>
        <Text variant="heading" style={styles.tagline}>
          Speak it. Doza sorts it.
        </Text>
        <Text variant="body" color={colors.textMuted} style={styles.subtitle}>
          Turn your voice into tasks, events, lists and notes — instantly.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button label="Create account" onPress={() => router.push('/register')} />
        <Button
          label="I already have an account"
          variant="secondary"
          onPress={() => router.push('/login')}
          style={styles.secondary}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'space-between',
    paddingVertical: spacing.xxl,
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
  },
  brand: {
    letterSpacing: 4,
    color: colors.accent,
  },
  tagline: {
    marginTop: spacing.md,
  },
  subtitle: {
    marginTop: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
  secondary: {
    marginTop: spacing.sm,
  },
});