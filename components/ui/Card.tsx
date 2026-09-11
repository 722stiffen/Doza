import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';
import PressableScale from './PressableScale';

export default function Card({ children, onPress = undefined, style }) {
  if (onPress) {
    return (
      <PressableScale onPress={onPress} style={[styles.card, style]}>
        {children}
      </PressableScale>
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
});