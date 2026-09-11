import { Text as RNText, StyleSheet } from 'react-native';
import { colors, typography } from '../../constants/theme';

const variants = {
  title: typography.title,
  heading: typography.heading,
  body: typography.body,
  label: typography.label,
  caption: typography.caption,
};

type TextProps = {
  variant?: keyof typeof variants;
  color?: string;
  style?: any;
  children?: any;
  [key: string]: any;
};

export default function Text({
  variant = 'body',
  color = colors.text,
  style,
  children,
  ...props
}: TextProps) {
  return (
    <RNText style={[styles.base, variants[variant], { color }, style]} {...props}>
      {children}
    </RNText>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },
});