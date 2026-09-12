import { StyleSheet, Switch, View } from 'react-native';
import { colors, spacing } from '../../constants/theme';
import Text from './Text';

type ToggleProps = {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Suppress the divider on the last row of a group. */
  last?: boolean;
};

/**
 * A labelled switch row.
 *
 * Rows inside one group are separated by a hairline divider; the last row in a
 * group passes `last` so the group does not end with a dangling line above its
 * rounded border.
 */
export default function Toggle({ label, description, value, onValueChange, last = false }: ToggleProps) {
  return (
    <View style={[styles.row, !last && styles.divider]}>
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
    paddingHorizontal: spacing.md,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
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