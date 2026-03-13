import '../global.css';
import { useEffect, useState } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import {
  Inter_300Light,
  Inter_400Regular,
  useFonts,
} from '@expo-google-fonts/inter';
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { SplashScreen } from '../components/ui/SplashScreen';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlayfairDisplay_600SemiBold,
    Inter_400Regular,
    Inter_300Light,
  });

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  // Load initial session from storage
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    // Listen for auth state changes (login, logout, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Route guard: redirect based on auth state
  useEffect(() => {
    if (loading || !fontsLoaded) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      // Not signed in — send to login
      router.replace('/(auth)' as any);
    } else if (session && inAuthGroup) {
      // Signed in but still on auth screen — send to app
      router.replace('/(tabs)' as any);
    }
  }, [session, loading, fontsLoaded, segments, router]);

  // Hold rendering until session + fonts are ready to avoid screen flash
  if (loading || !fontsLoaded) {
    return <SplashScreen />;
  }

  return <Slot />;
}
