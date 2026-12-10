import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C } from '../../ui';

const tab = (title: string, icon: keyof typeof Ionicons.glyphMap) => ({
  title,
  tabBarIcon: ({ color, size }: { color: ColorValue | null; size: number }) =>
    <Ionicons name={icon} size={size} color={typeof color === 'string' ? color : C.muted} />,
});

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.primary, tabBarInactiveTintColor: C.muted }}>
      <Tabs.Screen name="index" options={tab('Home', 'home')} />
      <Tabs.Screen name="schedule" options={tab('Schedule', 'calendar')} />
      <Tabs.Screen name="history" options={tab('History', 'stats-chart')} />
      <Tabs.Screen name="more" options={tab('More', 'ellipsis-horizontal')} />
    </Tabs>
  );
}
