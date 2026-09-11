import { StyleSheet, Switch, View } from 'react-native';
import { colors, spacing } from '../../constants/theme';
import Text from './Text';

export default function Toggle({ label, description, value, onValueChange }) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text variant="label">{label}</Text>
        {description ? (
          <Text variant="caption" color={colors.textMuted} style={styles.description}>
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.neutralBorder, true: colors.accent }}
        thumbColor={colors.text}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutralBorder,
  },
  text: {
    flex: 1,
    paddingRight: spacing.md,
  },
  description: {
    marginTop: spacing.xs,
  },
});