import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';

export default function Card({ children, onPress, style }) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    padding: spacing.md,
  },
  pressed: {
    opacity: 0.85,
  },
});