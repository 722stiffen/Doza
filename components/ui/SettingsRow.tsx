import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import PressableScale from './PressableScale';
import { colors, radius, spacing } from '../../constants/theme';

type SettingsRowProps = {
  icon?: any;
  label: string;
  description?: string;
  /** Right-aligned caption, e.g. the current value. */
  value?: string;
  onPress?: () => void;
  tint?: string;
  /** Suppress the bottom divider on the last row of a group. */
  last?: boolean;
  danger?: boolean;
  /** Rows that perform an action rather than navigating hide the chevron. */
  chevron?: boolean;
};

/**
 * One tappable row inside a settings group.
 *
 * The icon sits in a tinted square keyed to the row's accent, which makes a
 * group scannable by colour instead of forcing a read of every label.
 */
export default function SettingsRow({
  icon,
  label,
  description,
  value,
  onPress,
  tint = colors.accent,
  last = false,
  danger = false,
  chevron = true,
}: SettingsRowProps) {
  const accent = danger ? colors.danger : tint;
  const showIcon = Boolean(icon);

  return (
    <PressableScale
      onPress={onPress}
      style={[styles.row, !last && styles.divider]}
      accessibilityLabel={label}
    >
      {showIcon ? (
        <View style={[styles.iconWrap, { backgroundColor: `${accent}22`, borderColor: `${accent}55` }]}>
          <Ionicons name={icon} size={17} color={accent} />
        </View>
      ) : null}

      <View style={[styles.text, !showIcon && styles.textNoIcon]}>
        <Text variant="body" color={danger ? colors.danger : colors.text}>
          {label}
        </Text>
        {description ? (
          <Text variant="caption" color={colors.textMuted} style={styles.description}>
            {description}
          </Text>
        ) : null}
      </View>

      {value ? (
        <Text variant="caption" color={colors.textMuted} style={styles.value}>
          {value}
        </Text>
      ) : null}

      {chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.neutralBorder,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    marginLeft: spacing.md,
    paddingRight: spacing.sm,
  },
  textNoIcon: {
    marginLeft: 0,
  },
  description: {
    marginTop: 2,
  },
  value: {
    marginRight: spacing.sm,
  },
});