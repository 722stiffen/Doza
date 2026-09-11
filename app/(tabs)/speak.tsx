import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { colors, spacing } from '../../constants/theme';

export default function Speak() {
  const router = useRouter();

  return (
    <Screen style={styles.container}>
      <View style={styles.center}>
        <Text variant="heading">Speak to KAYA</Text>
        <Text variant="body" color={colors.textMuted} style={styles.sub}>
          Voice capture lands in V1. For now use quick text capture.
        </Text>

        <Pressable style={styles.mic} onPress={() => router.push('/(tabs)')}>
          <View style={styles.micInner}>
            <View style={styles.micDot} />
          </View>
        </Pressable>
      </View>

      <Button label="Back to Home" variant="secondary" onPress={() => router.push('/(tabs)')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'space-between',
    paddingVertical: spacing.xl,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sub: {
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  mic: {
    marginTop: spacing.xl,
  },
  micInner: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.text,
  },
});