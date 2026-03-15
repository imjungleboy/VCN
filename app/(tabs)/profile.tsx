import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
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

function AvatarPlaceholder({ initial }: { initial: string }) {
  return (
    <View
      className="w-20 h-20 rounded-full items-center justify-center"
      style={{ backgroundColor: '#1e1f24', borderWidth: 1.5, borderColor: '#D4AF37' }}
    >
      <Text style={{ fontFamily: 'PlayfairDisplay_600SemiBold', color: '#D4AF37', fontSize: 28 }}>
        {initial.toUpperCase()}
      </Text>
    </View>
  );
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
    try {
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
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setError(message);
      setLoading(false);
      setSettingUp(false);
    }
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

  const initial = profile.xUsername?.[0] ?? '?';

  return (
    <SafeAreaView className="flex-1 bg-obsidian">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingTop: 48, paddingHorizontal: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar — show placeholder if URL is null or fails to load */}
        {profile.avatarUrl && !avatarError ? (
          <Image
            source={{ uri: profile.avatarUrl }}
            className="w-20 h-20 rounded-full"
            style={{ borderWidth: 1.5, borderColor: '#D4AF37' }}
            onError={() => setAvatarError(true)}
          />
        ) : (
          <AvatarPlaceholder initial={initial} />
        )}

        {/* Username */}
        <Text
          style={{ fontFamily: 'PlayfairDisplay_600SemiBold', marginTop: 16 }}
          className="text-frost text-xl"
        >
          @{profile.xUsername ?? '—'}
        </Text>

        {/* Follower count */}
        <Text
          style={{ fontFamily: 'Inter_300Light', marginTop: 4 }}
          className="text-[#888] text-sm"
        >
          {formatFollowers(profile.xFollowers)} followers
        </Text>

        {/* Badges */}
        <View className="flex-row gap-2 mt-4">
          {/* Tier badge */}
          {profile.tier === 'pro' ? (
            <View className="px-3 py-1 rounded-full bg-gold">
              <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: '#0B0C10' }}>
                PRO
              </Text>
            </View>
          ) : (
            <View className="px-3 py-1 rounded-full" style={{ backgroundColor: '#1e1f24' }}>
              <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: '#555' }}>
                FREE
              </Text>
            </View>
          )}

          {/* Verified badge — only when is_verified */}
          {profile.isVerified && (
            <View className="px-3 py-1 rounded-full bg-gold">
              <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: '#0B0C10' }}>
                ✓ Verified
              </Text>
            </View>
          )}
        </View>

        {/* Divider */}
        <View className="w-full h-px mt-10 mb-2" style={{ backgroundColor: '#1e1f24' }} />

        {/* Upgrade to Pro — only for free users */}
        {profile.tier === 'free' && (
          <TouchableOpacity
            className="w-full h-14 flex-row items-center px-2"
            onPress={() => setShowUpgradeSheet(true)}
          >
            <Text
              style={{ fontFamily: 'Inter_400Regular', flex: 1 }}
              className="text-frost text-sm"
            >
              Upgrade to Pro
            </Text>
            <Text className="text-gold text-sm">→</Text>
          </TouchableOpacity>
        )}

        {/* Sign Out */}
        <TouchableOpacity
          className="w-full h-14 flex-row items-center px-2"
          onPress={() =>
            Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Sign Out',
                style: 'destructive',
                onPress: async () => {
                  await signOut();
                  // onAuthStateChange in _layout.tsx handles redirect to /(auth)
                },
              },
            ])
          }
        >
          <Text
            style={{ fontFamily: 'Inter_400Regular' }}
            className="text-error text-sm"
          >
            Sign Out
          </Text>
        </TouchableOpacity>

      </ScrollView>

      {/* Upgrade coming-soon modal */}
      <Modal
        visible={showUpgradeSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowUpgradeSheet(false)}
      >
        <Pressable
          className="flex-1 justify-end"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          onPress={() => setShowUpgradeSheet(false)}
        >
          <Pressable onPress={(e) => e.stopPropagation()}>
            <View
              className="rounded-t-2xl px-7 pt-8 pb-12"
              style={{ backgroundColor: '#141519' }}
            >
              <Text
                style={{ fontFamily: 'PlayfairDisplay_600SemiBold' }}
                className="text-frost text-xl mb-3"
              >
                Pro is coming soon
              </Text>
              <Text
                style={{ fontFamily: 'Inter_300Light' }}
                className="text-[#888] text-sm leading-6 mb-8"
              >
                Unlock advanced tools, priority placement, and verified status perks.
              </Text>
              <TouchableOpacity
                className="w-full h-11 bg-gold rounded-lg items-center justify-center"
                onPress={() => setShowUpgradeSheet(false)}
              >
                <Text
                  style={{ fontFamily: 'Inter_400Regular' }}
                  className="text-obsidian text-sm"
                >
                  Got it
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

    </SafeAreaView>
  );
}
