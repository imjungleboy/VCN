import { Tabs } from 'expo-router';
import { colors } from '../../constants/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor: colors.obsidian,
          borderTopColor: '#1e1f24',
        },
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: '#555',
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index"     options={{ title: 'Home' }} />
      <Tabs.Screen name="radar"     options={{ title: 'Radar' }} />
      <Tabs.Screen name="workspace" options={{ title: 'Workspace' }} />
      <Tabs.Screen name="studio"    options={{ title: 'Studio' }} />
      <Tabs.Screen name="profile"   options={{ title: 'Profile' }} />
    </Tabs>
  );
}
