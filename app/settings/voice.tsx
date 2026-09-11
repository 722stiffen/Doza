import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Screen from '../../components/ui/Screen';
import Text from '../../components/ui/Text';
import Toggle from '../../components/ui/Toggle';
import Button from '../../components/ui/Button';
import { PREF_KEYS, getPrefs, setPrefs } from '../../lib/prefs';
import { spacing } from '../../constants/theme';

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
      <View style={styles.content}>
        <Text variant="title" style={styles.title}>
          Voice settings
        </Text>
        <Text variant="caption" style={styles.sub}>
          Controls how Doza captures and saves what you say.
        </Text>

        <View style={styles.list}>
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
          />
        </View>

        <Text variant="label" style={styles.label}>
          Language
        </Text>
        <View style={styles.languages}>
          {LANGUAGES.map((language) => (
            <Button
              key={language.value}
              label={language.label}
              variant={language.value === prefs.language ? 'primary' : 'secondary'}
              onPress={() => update('language', language.value)}
              style={styles.languageButton}
            />
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  title: {
    marginTop: spacing.lg,
  },
  sub: {
    marginTop: spacing.xs,
  },
  list: {
    marginTop: spacing.lg,
  },
  label: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  languages: {
    gap: spacing.sm,
  },
  languageButton: {
    height: 46,
  },
});