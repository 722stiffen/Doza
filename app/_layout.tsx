import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import QueryProvider from '../providers/QueryProvider';
import { AuthProvider, useAuth } from '../providers/AuthProvider';
import { ToastProvider } from '../providers/ToastProvider';
import { colors } from '../constants/theme';

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const onProfileSetup = (segments as string[])[1] === 'profile-setup';
    const onIndex = !segments[0];

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/welcome');
      return;
    }

    if (session && (inAuthGroup || onIndex) && !onProfileSetup) {
      router.replace('/(tabs)');
    }
  }, [session, isLoading, segments, router]);

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.neutral },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="day" />
      <Stack.Screen name="events" />
      <Stack.Screen name="notes" />
      <Stack.Screen name="list/[id]" />
      <Stack.Screen name="voice/processing" />
      <Stack.Screen name="voice/confirm" />
      <Stack.Screen name="voice/quick" options={{ presentation: 'modal' }} />
      <Stack.Screen name="settings/profile" />
      <Stack.Screen name="settings/notifications" />
      <Stack.Screen name="settings/voice" />
      <Stack.Screen name="settings/privacy" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <QueryProvider>
      <SafeAreaProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar style="light" />
            <RootNavigator />
          </ToastProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </QueryProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.neutral,
  },
});