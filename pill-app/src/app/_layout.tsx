import { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider } from '../store';
import { OPEN_TAKE, useLastReminderTap } from '../reminders';

// Tapping a dose alarm opens the "Take your pill" screen, also when it launched the app
function OpenFromReminder() {
  const tap = useLastReminderTap();
  useEffect(() => {
    if (tap?.notification.request.content.data?.url === OPEN_TAKE) router.push(OPEN_TAKE);
  }, [tap]);
  return null;
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
      <OpenFromReminder />
    </StoreProvider>
  );
}
