import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Screen from '../../components/ui/Screen';
import AppHeader from '../../components/ui/AppHeader';
import Text from '../../components/ui/Text';
import Toggle from '../../components/ui/Toggle';
import PressableScale from '../../components/ui/PressableScale';
import { PREF_KEYS, getPrefs, setPrefs } from '../../lib/prefs';
import { colors, radius, spacing } from '../../constants/theme';

const DEFAULTS = {
  autoTranscribe: true,
  confirmBeforeSave: true,
  language: 'en',
};

const LANGUAGES = [
  { label: 'English', value: 'en' },
  { label: 'Deutsch', value: 'de' },
  { label: 'Türkçe', value: 'tr' },
];

export default function VoiceSettings() {
  const [prefs, setLocal] = useState(DEFAULTS);

  useEffect(() => {
    let active = true;
    getPrefs(PREF_KEYS.voice).then((stored) => {
      if (!active) return;
      setLocal({ ...DEFAULTS, ...stored });
    });
    return () => {
      active = false;
    };
  }, []);

  const update = (key, value) => {
    const next = { ...prefs, [key]: value };
    setLocal(next);
    setPrefs(PREF_KEYS.voice, next);
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppHeader
          title="Voice"
          subtitle="How Doza captures and saves what you say."
        />

        <View style={styles.group}>
          <Toggle
            label="Auto-transcribe"
            description="Convert speech to text as soon as you stop talking."
            value={prefs.autoTranscribe}
            onValueChange={(value) => update('autoTranscribe', value)}
          />
          <Toggle
            label="Confirm before saving"
            description="Show the parsed items before writing them."
            value={prefs.confirmBeforeSave}
            onValueChange={(value) => update('confirmBeforeSave', value)}
            last
          />
        </View>

        <Text variant="label" color={colors.textMuted} style={styles.label}>
          LANGUAGE
        </Text>
        {/* A segmented row reads faster than three stacked buttons, and shows
            the current choice without needing a filled/outline comparison. */}
        <View style={styles.segment}>
          {LANGUAGES.map((language) => {
            const active = language.value === prefs.language;
            return (
              <PressableScale
                key={language.value}
                onPress={() => update('language', language.value)}
                style={[styles.segmentItem, active && styles.segmentItemOn]}
                accessibilityLabel={`Use ${language.label}`}
              >
                <Text variant="label" color={active ? colors.text : colors.textMuted}>
                  {language.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  group: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    overflow: 'hidden',
  },
  label: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
    letterSpacing: 0.5,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.neutralSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segmentItem: {
    flex: 1,
    height: 42,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemOn: {
    backgroundColor: colors.accent,
  },
});