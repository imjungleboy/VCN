import { Stack } from 'expo-router';

// Headerless stack for auth screens (login, callback)
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
