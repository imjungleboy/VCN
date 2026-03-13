import { useEffect, useRef } from 'react';
import { View, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { supabase } from '../../lib/supabase';

const TIMEOUT_MS = 10_000;

/**
 * OAuth callback screen.
 *
 * PRIMARY path (native): The normal flow goes through lib/auth.ts →
 *   WebBrowser.openAuthSessionAsync → exchangeCodeForSession. In that flow
 *   the browser is intercepted before the app navigates here. This screen
 *   is only reached in the COLD-START scenario (app backgrounded during
 *   OAuth, then resumed via the vcn:// deep-link).
 *
 * To avoid double-exchanging an already-consumed code, we check for an
 * existing session first. If session already exists (normal path completed),
 * we do nothing and let _layout.tsx redirect to /(tabs).
 *
 * WEB path: detectSessionInUrl: true in supabase.ts handles the exchange
 * automatically. This screen just renders while waiting for onAuthStateChange.
 */
export default function CallbackScreen() {
  const router = useRouter();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    // Web: Supabase reads the session from the URL hash automatically.
    // Just wait for onAuthStateChange in _layout.tsx to redirect.
    if (Platform.OS === 'web') return;

    async function handleNativeCallback() {
      // If signInWithX() already completed the exchange, a session exists.
      // Don't attempt a second exchange — the code is already consumed.
      const { data: { session } } = await supabase.auth.getSession();
      if (session) return; // _layout.tsx onAuthStateChange will redirect

      // Cold-start path: get the deep-link URL and exchange the code
      const url = await Linking.getInitialURL();
      if (!url) {
        router.replace({ pathname: '/(auth)', params: { error: 'no_redirect_url' } } as any);
        return;
      }

      const { error } = await supabase.auth.exchangeCodeForSession(url);
      if (error) {
        router.replace({ pathname: '/(auth)', params: { error: 'auth_failed' } } as any);
      }
      // On success, onAuthStateChange fires SIGNED_IN → _layout.tsx routes to /(tabs)
    }

    const timeout = setTimeout(() => {
      router.replace({ pathname: '/(auth)', params: { error: 'timeout' } } as any);
    }, TIMEOUT_MS);

    handleNativeCallback().finally(() => clearTimeout(timeout));

    return () => clearTimeout(timeout);
  }, [router]);

  return (
    <View className="flex-1 items-center justify-center bg-obsidian">
      <ActivityIndicator color="#D4AF37" size="large" />
    </View>
  );
}
