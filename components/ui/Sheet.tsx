import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../../constants/theme';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  children?: any;
};

/**
 * A bottom sheet that stays usable while the keyboard is up.
 *
 * The sheets in this app are anchored to the bottom of the screen, so without
 * help the keyboard covers the very fields the user is typing into. Two things
 * fix that:
 *
 *   1. `KeyboardAvoidingView` with `padding` lifts the sheet by the keyboard
 *      height on iOS, which does not resize the window on its own.
 *   2. On Android the window is resized instead, so `padding` would double the
 *      offset — `height` is the right behaviour there. The app also needs
 *      `softwareKeyboardLayoutMode: "resize"` in app.json, otherwise Android
 *      pans the whole window up and the sheet drifts off screen.
 *
 * The content scrolls, so a tall form (events have four fields) still reaches
 * its buttons on a short screen with the keyboard open.
 */
export default function Sheet({ visible, onClose, children }: SheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Tapping the backdrop dismisses; taps inside must not bubble out. */}
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable
            style={[styles.sheet, { paddingBottom: spacing.xl + insets.bottom }]}
            onPress={() => {}}
          >
            <View style={styles.grabber} />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.content}
            >
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    // Never let one sheet swallow the whole screen on a small device.
    maxHeight: '90%',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.neutralBorder,
    marginBottom: spacing.md,
  },
  content: {
    paddingBottom: spacing.sm,
  },
});