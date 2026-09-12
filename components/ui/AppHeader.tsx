import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import { colors, spacing } from '../../constants/theme';

type AppHeaderProps = {
  title?: string;
  subtitle?: string;
  /** Optional control pinned to the right of the back row. */
  right?: any;
};

/**
 * The header used by every settings screen.
 *
 * These screens are pushed onto the stack from the More tab, and previously
 * had no way back except the system gesture — a dead end on Android without
 * a visible affordance. The back button lives here so every settings screen
 * gets one for free.
 *
 * Horizontal padding is intentionally NOT applied: these screens already pad
 * their content, so the header inherits it and the title lines up with the
 * fields below. The back chevron pulls left slightly so its glyph, rather than
 * its tap target, sits flush with the text.
 */
export default function AppHeader({ title, subtitle, right = null }: AppHeaderProps) {
  const router = useRouter();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/more');
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          onPress={goBack}
          hitSlop={12}
          style={styles.back}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        {right}
      </View>

      <Text variant="title" style={styles.title}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="caption" color={colors.textMuted} style={styles.subtitle}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 40,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.sm,
  },
  title: {
    marginTop: spacing.sm,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: spacing.xs,
  },
});