import { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';
import PressableScale from './PressableScale';

export default function Card({
  children,
  onPress = undefined,
  style = undefined,
  accent = undefined,
  index = 0,
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 300,
      delay: Math.min(index, 8) * 40,
      useNativeDriver: true,
    }).start();
  }, [anim, index]);

  const card = (
    <Animated.View
      style={[
        styles.card,
        accent ? { borderLeftWidth: 3, borderLeftColor: accent } : null,
        style,
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [10, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );

  if (onPress) {
    return (
      <PressableScale onPress={onPress} style={styles.pressable}>
        {card}
      </PressableScale>
    );
  }
  return card;
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radius.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    padding: spacing.md,
  },
});