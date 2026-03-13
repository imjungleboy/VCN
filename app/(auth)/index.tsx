import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { signInWithX } from '../../lib/auth';

export default function LoginScreen() {
  const { error: routeError } = useLocalSearchParams<{ error?: string }>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Show error passed from callback screen (e.g. timeout or exchange failure)
  useEffect(() => {
    if (routeError) setError('Sign in failed. Please try again.');
  }, [routeError]);

  async function handleSignIn() {
    setLoading(true);
    setError(null);
    const { error: authError } = await signInWithX();
    if (authError) setError(authError);
    setLoading(false);
  }

  return (
    <View className="flex-1 bg-obsidian items-center justify-center px-7">
      {/* Logo */}
      <Text
        style={{ fontFamily: 'PlayfairDisplay_600SemiBold', letterSpacing: 4 }}
        className="text-gold text-4xl mb-1"
      >
        VCN
      </Text>

      {/* Tagline */}
      <Text
        style={{ fontFamily: 'Inter_300Light', letterSpacing: 2 }}
        className="text-[#888] text-[10px] uppercase mb-7"
      >
        Verified Creator Network
      </Text>

      {/* Gold divider — gradient transparent → gold → transparent */}
      <LinearGradient
        colors={['transparent', '#D4AF37', 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ width: 40, height: 1, marginBottom: 28 }}
      />

      {/* Headline */}
      <Text
        style={{ fontFamily: 'PlayfairDisplay_600SemiBold' }}
        className="text-frost text-xl text-center leading-7 mb-9"
      >
        The Trust-First Network{'\n'}for High-Value Creators
      </Text>

      {/* CTA button */}
      <TouchableOpacity
        className="w-full h-11 bg-gold rounded-lg items-center justify-center flex-row gap-2"
        onPress={handleSignIn}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel="Continue with X"
      >
        {loading ? (
          <ActivityIndicator color="#0B0C10" />
        ) : (
          <>
            <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 16, fontWeight: '700' }}
              className="text-obsidian">
              𝕏
            </Text>
            <Text style={{ fontFamily: 'Inter_400Regular', letterSpacing: 0.5 }}
              className="text-obsidian font-semibold text-sm">
              Continue with X
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Error state */}
      {error && (
        <Text
          style={{ fontFamily: 'Inter_400Regular' }}
          className="text-error text-xs text-center mt-3"
        >
          {error}
        </Text>
      )}

      {/* Footer */}
      <View className="flex-row mt-8 gap-1">
        <Text style={{ fontFamily: 'Inter_300Light' }} className="text-[#555] text-[10px]">
          By continuing you agree to our
        </Text>
        <TouchableOpacity onPress={() => Linking.openURL('https://vcn.app/terms')}>
          <Text style={{ fontFamily: 'Inter_300Light' }} className="text-[#555] text-[10px] underline">
            Terms
          </Text>
        </TouchableOpacity>
        <Text style={{ fontFamily: 'Inter_300Light' }} className="text-[#555] text-[10px]">·</Text>
        <TouchableOpacity onPress={() => Linking.openURL('https://vcn.app/privacy')}>
          <Text style={{ fontFamily: 'Inter_300Light' }} className="text-[#555] text-[10px] underline">
            Privacy
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
