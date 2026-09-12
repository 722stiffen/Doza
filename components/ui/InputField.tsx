import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import { colors, radius, spacing } from '../../constants/theme';

type InputFieldProps = {
  label?: string;
  icon?: any;
  error?: string | null;
  /** Rendered at the right edge — used for the show/hide password toggle. */
  trailing?: any;
  style?: any;
  onBlur?: any;
  onFocus?: any;
  [key: string]: any;
};

/**
 * A labelled text input with a leading icon and an inline error.
 *
 * The border and icon pick up the accent colour while focused and switch to
 * the danger colour when invalid, so the state of a field is readable at a
 * glance rather than only from the message underneath it.
 */
export default function InputField({
  label,
  icon,
  error,
  trailing,
  style,
  onBlur,
  onFocus,
  ...props
}: InputFieldProps) {
  const [focused, setFocused] = useState(false);
  const invalid = Boolean(error);

  const iconColor = invalid ? colors.danger : focused ? colors.accent : colors.textMuted;

  return (
    <View style={[styles.wrap, style]}>
      {label ? (
        <Text variant="label" color={colors.textMuted} style={styles.label}>
          {label}
        </Text>
      ) : null}

      <View
        style={[
          styles.row,
          focused && styles.rowFocused,
          invalid && styles.rowInvalid,
        ]}
      >
        {icon ? <Ionicons name={icon} size={18} color={iconColor} style={styles.icon} /> : null}

        <TextInput
          {...props}
          style={styles.input}
          placeholderTextColor={colors.textMuted}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />

        {trailing}
      </View>

      {error ? (
        <Text variant="caption" color={colors.danger} style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: spacing.md,
  },
  label: {
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  rowFocused: {
    borderColor: colors.accent,
    backgroundColor: colors.neutralSoft,
  },
  rowInvalid: {
    borderColor: colors.danger,
  },
  icon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    height: '100%',
    color: colors.text,
    fontSize: 16,
    padding: 0,
  },
  error: {
    marginTop: spacing.xs,
    marginLeft: spacing.xs,
  },
});