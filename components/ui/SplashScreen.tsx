import { View, ActivityIndicator } from 'react-native';

/**
 * Shown while the root layout resolves session state and loads fonts.
 * Full-screen obsidian background to prevent any flash of content.
 */
export function SplashScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-obsidian">
      <ActivityIndicator color="#D4AF37" size="large" />
    </View>
  );
}
