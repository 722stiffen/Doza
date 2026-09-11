import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../constants/theme';

const RING_COUNT = 3;
const RING_DURATION = 1600;
const RING_STAGGER = 400;

type MicButtonProps = {
  listening?: boolean;
  busy?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  size?: number;
  style?: any;
};

export default function MicButton({
  listening = false,
  busy = false,
  onPress,
  disabled = false,
  size = 120,
  style,
}: MicButtonProps) {
  const rings = useRef(
    Array.from({ length: RING_COUNT }, () => new Animated.Value(0))
  ).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!listening) {
      rings.forEach((ring) => ring.setValue(0));
      breathe.setValue(0);
      return undefined;
    }

    const timers = [];
    const loops = rings.map((ring, index) => {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(ring, {
            toValue: 1,
            duration: RING_DURATION,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(ring, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );
      timers.push(setTimeout(() => loop.start(), index * RING_STAGGER));
      return loop;
    });

    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    breatheLoop.start();

    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      loops.forEach((loop) => loop.stop());
      breatheLoop.stop();
    };
  }, [listening, rings, breathe]);

  const handlePressIn = () => {
    Animated.spring(press, {
      toValue: 0.94,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(press, {
      toValue: 1,
      useNativeDriver: true,
      speed: 40,
      bounciness: 8,
    }).start();
  };

  const coreScale = Animated.multiply(
    press,
    breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] })
  );
  const iconSize = Math.round(size * 0.42);

  return (
    <View style={[styles.wrap, { width: size, height: size }, style]}>
      {listening
        ? rings.map((ring, index) => (
            <Animated.View
              key={index}
              pointerEvents="none"
              style={[
                styles.ring,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0] }),
                  transform: [
                    { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) },
                  ],
                },
              ]}
            />
          ))
        : null}

      <Animated.View style={{ transform: [{ scale: coreScale }] }}>
        <Pressable
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Stop listening' : 'Start listening'}
          style={[
            styles.core,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: listening ? colors.accentMuted : colors.accent,
            },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Ionicons name={listening ? 'stop' : 'mic'} size={iconSize} color={colors.text} />
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    backgroundColor: colors.accent,
  },
  core: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});