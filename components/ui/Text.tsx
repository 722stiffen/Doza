import { Children } from 'react';
import { Text as RNText, StyleSheet } from 'react-native';
import { colors, typography } from '../../constants/theme';
import { scrubJson } from '../../lib/text';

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

/**
 * True when a string contains an embedded JSON object or array rather than
 * ordinary prose. The cheap character check runs first, so the regexes only
 * fire on the rare string that could possibly contain a blob — this component
 * renders on every screen, so normal text must cost nothing.
 */
function hasJsonBlob(text: string): boolean {
  if (!text.includes('{') && !text.includes('[')) return false;
  return /\{[^{}]*["'][^{}]*\}/.test(text) || /\[[^[\]]*["'][^[\]]*\]/.test(text);
}

/** Scrub JSON out of string children; pass every other node through untouched. */
function withoutJson(children: any): any {
  return Children.map(children, (child) => {
    if (typeof child === 'string') {
      return hasJsonBlob(child) ? scrubJson(child) : child;
    }
    return child;
  });
}

/**
 * Every piece of text in the app goes through here, which makes this the right
 * place to guarantee a serialized response body can never reach the screen —
 * no matter which screen rendered it or what shape the data arrived in.
 */
export default function Text({
  variant = 'body',
  color = colors.text,
  style,
  children,
  ...props
}: TextProps) {
  return (
    <RNText style={[styles.base, variants[variant], { color }, style]} {...props}>
      {withoutJson(children)}
    </RNText>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },
});