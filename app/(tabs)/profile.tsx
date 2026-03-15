import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { signOut } from '../../lib/auth';

type ProfileData = {
  avatarUrl: string | null;
  xUsername: string | null;
  xFollowers: number;
  isVerified: boolean;
  tier: 'free' | 'pro';
};

function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function ProfileScreen() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingUp, setSettingUp] = useState(false); // true during PGRST116 retry wait
  const [error, setError] = useState<string | null>(null);
  const [showUpgradeSheet, setShowUpgradeSheet] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const setupRetries = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function fetchProfile() {
    setLoading(true);
    setError(null);
    setSettingUp(false);
    setAvatarError(false);
    setupRetries.current = 0;
    if (retryTimer.current) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
    await loadProfile();
  }

  async function loadProfile() {
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData?.session;

    if (!session) {
      // Should not happen on authenticated screens — sign out defensively
      await signOut();
      return;
    }

    const userId = session.user.id;
    const avatarUrl = (session.user.user_metadata?.avatar_url as string) ?? null;

    const { data, error: dbError } = await supabase
      .from('profiles')
      .select('x_username, x_followers, is_verified, tier')
      .eq('id', userId)
      .single();

    if (dbError) {
      if (dbError.code === 'PGRST116') {
        // Profile row not yet created — trigger may still be running
        if (setupRetries.current < 3) {
          setupRetries.current += 1;
          setLoading(false);
          setSettingUp(true);
          retryTimer.current = setTimeout(() => loadProfile(), 1500);
          return;
        }
        // Exceeded retries — surface as generic error
        setError('Could not load your profile. Please try again.');
        setLoading(false);
        setSettingUp(false);
        return;
      }
      setError(dbError.message);
      setLoading(false);
      return;
    }

    setProfile({
      avatarUrl,
      xUsername: data.x_username ?? null,
      xFollowers: data.x_followers ?? 0,
      isVerified: data.is_verified ?? false,
      tier: (data.tier as 'free' | 'pro') ?? 'free',
    });
    setLoading(false);
    setSettingUp(false);
  }

  useEffect(() => {
    fetchProfile();
    return () => {
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
      }
    };
  }, []);

  if (loading) {
    return (
      <View className="flex-1 bg-obsidian items-center justify-center">
        <ActivityIndicator color="#D4AF37" size="large" />
      </View>
    );
  }

  if (settingUp) {
    return (
      <View className="flex-1 bg-obsidian items-center justify-center gap-3">
        <ActivityIndicator color="#D4AF37" size="large" />
        <Text
          style={{ fontFamily: 'Inter_300Light' }}
          className="text-[#888] text-sm"
        >
          Setting up your profile…
        </Text>
      </View>
    );
  }

  if (error || !profile) {
    return (
      <View className="flex-1 bg-obsidian items-center justify-center gap-4 px-7">
        <Text
          style={{ fontFamily: 'Inter_400Regular' }}
          className="text-error text-sm text-center"
        >
          {error ?? 'Something went wrong.'}
        </Text>
        <TouchableOpacity
          className="h-10 px-6 bg-gold rounded-lg items-center justify-center"
          onPress={fetchProfile}
        >
          <Text
            style={{ fontFamily: 'Inter_400Regular' }}
            className="text-obsidian font-semibold text-sm"
          >
            Retry
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return <View className="flex-1 bg-obsidian" />;
}
