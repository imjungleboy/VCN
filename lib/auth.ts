import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

// Required on iOS to dismiss the in-app browser after the OAuth redirect returns
WebBrowser.maybeCompleteAuthSession();

/**
 * Sign in with X (Twitter) using Supabase-managed PKCE OAuth.
 *
 * Flow:
 *   1. Get the OAuth URL from Supabase (skipBrowserRedirect: true so we open it manually)
 *   2. Open it with WebBrowser.openAuthSessionAsync — this intercepts the vcn:// redirect
 *      and returns the full redirect URL without ever navigating app/(auth)/callback.tsx
 *   3. Exchange the code in the redirect URL for a Supabase session here in this function
 *   4. onAuthStateChange in the root layout fires SIGNED_IN → routes to /(tabs)
 *
 * NOTE: app/(auth)/callback.tsx exists only for the cold-start deep-link scenario
 * (e.g. the app was backgrounded during OAuth). It checks for an existing session first
 * to avoid re-exchanging a code that was already consumed here.
 */
export async function signInWithX(): Promise<{ error: string | null }> {
  const redirectTo = makeRedirectUri({
    scheme: 'vcn',
    path: '(auth)/callback',
  });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'twitter',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error || !data.url) {
    return { error: error?.message ?? 'Could not generate OAuth URL' };
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type === 'cancel') return { error: null }; // user dismissed — not an error
  if (result.type !== 'success') return { error: 'Authentication was dismissed' };

  // Exchange the auth code. This is the primary exchange path on native.
  const { error: sessionError } = await supabase.auth.exchangeCodeForSession(result.url);
  if (sessionError) return { error: sessionError.message };

  return { error: null };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
