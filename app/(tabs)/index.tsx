import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { signOut } from '../../lib/auth';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type DashboardData = {
  avatarUrl: string | null;
  xUsername: string | null;
  xFollowers: number;
  tier: 'free' | 'pro';
};

type NotificationType = 'welcome' | 'collab_request' | 'new_member';

type Notification = {
  id: string;
  type: NotificationType;
  actor_handle: string | null;
  body: string;
  created_at: string;
};

// ---------------------------------------------------------------------------
// Utility functions (duplicated here — no shared util file in this phase)
// ---------------------------------------------------------------------------

function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function notifTitle(n: Notification): string {
  switch (n.type) {
    case 'welcome': return 'Welcome to VCN';
    case 'collab_request': return 'New collab request';
    case 'new_member': return n.actor_handle ? `@${n.actor_handle} joined` : 'New member joined';
    default: return n.body;
  }
}

function notifBody(n: Notification): string {
  switch (n.type) {
    case 'welcome': return n.body;
    case 'collab_request': return n.actor_handle ? `@${n.actor_handle} wants to collaborate` : n.body;
    case 'new_member': return n.body;
    default: return '';
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function AvatarPlaceholder({ initial }: { initial: string }) {
  return (
    <View
      style={{
        width: 44, height: 44, borderRadius: 22,
        backgroundColor: '#1e1f24',
        borderWidth: 1.5, borderColor: '#D4AF37',
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: 'PlayfairDisplay_600SemiBold', color: '#D4AF37', fontSize: 18 }}>
        {initial.toUpperCase()}
      </Text>
    </View>
  );
}

const NOTIF_ICON: Record<NotificationType, string> = {
  welcome: '✓',
  collab_request: '🤝',
  new_member: '👤',
};

const NOTIF_ICON_STYLE: Record<NotificationType, { bg: string; border: string }> = {
  welcome:        { bg: 'rgba(212,175,55,0.1)',   border: 'rgba(212,175,55,0.25)' },
  collab_request: { bg: 'rgba(138,154,134,0.12)', border: 'rgba(138,154,134,0.25)' },
  new_member:     { bg: 'rgba(248,249,250,0.05)', border: '#1e1f24' },
};

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function DashboardScreen() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  // fetchDashboard resets UI state before each fetch attempt (including retries).
  // loadDashboard contains the actual async logic so it can be called cleanly from fetchDashboard.
  async function fetchDashboard() {
    setLoading(true);
    setError(null);
    setAvatarError(false);
    await loadDashboard();
  }

  async function loadDashboard() {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData?.session;

      // Defensive: should not happen on authenticated screens
      if (!session || !session.user) {
        await signOut();
        // onAuthStateChange in _layout.tsx fires SIGNED_OUT and calls router.replace('/(auth)')
        return;
      }

      const userId = session.user.id;
      const avatarUrl = (session.user.user_metadata?.avatar_url as string) ?? null;

      // Fire both DB queries in parallel; notifications failure must not block the render
      const [profileResult, notifResult] = await Promise.allSettled([
        supabase
          .from('profiles')
          .select('x_username, x_followers, tier')
          .eq('id', userId)
          .single(),
        supabase
          .from('notifications')
          .select('id, type, actor_handle, body, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

      // profiles is load-bearing — surface errors to the error state
      if (profileResult.status === 'rejected') {
        setError((profileResult.reason as Error).message ?? 'Failed to load profile.');
        setLoading(false);
        return;
      }
      if (profileResult.value.error) {
        setError(profileResult.value.error.message);
        setLoading(false);
        return;
      }

      const data = profileResult.value.data!;
      setDashboard({
        avatarUrl,
        xUsername: data.x_username ?? null,
        xFollowers: data.x_followers ?? 0,
        tier: (data.tier === 'free' || data.tier === 'pro') ? data.tier : 'free',
      });

      // notifications: silent degradation on failure — empty feed is acceptable
      if (notifResult.status === 'fulfilled' && !notifResult.value.error) {
        const rows = notifResult.value.data ?? [];
        setNotifications(
          rows.map((row) => ({
            id: row.id as string,
            type: (row.type === 'welcome' || row.type === 'collab_request' || row.type === 'new_member')
              ? (row.type as NotificationType)
              : 'welcome',
            actor_handle: (row.actor_handle as string | null) ?? null,
            body: row.body as string,
            created_at: row.created_at as string,
          }))
        );
      }

      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <View className="flex-1 bg-obsidian items-center justify-center">
        <ActivityIndicator color="#D4AF37" size="large" />
      </View>
    );
  }

  if (error || !dashboard) {
    return (
      <View className="flex-1 bg-obsidian items-center justify-center gap-4 px-7">
        <Text style={{ fontFamily: 'Inter_400Regular' }} className="text-error text-sm text-center">
          {error ?? 'Something went wrong.'}
        </Text>
        <TouchableOpacity
          className="h-10 px-6 bg-gold rounded-lg items-center justify-center"
          onPress={fetchDashboard}
        >
          <Text style={{ fontFamily: 'Inter_400Regular' }} className="text-obsidian text-sm">
            Retry
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const initial = dashboard.xUsername?.[0] ?? '?';

  return (
    <SafeAreaView className="flex-1 bg-obsidian">
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* ------------------------------------------------------------------ */}
        {/* Stats Banner                                                         */}
        {/* ------------------------------------------------------------------ */}
        <View
          style={{
            margin: 12,
            padding: 20,
            backgroundColor: '#141519',
            borderRadius: 20,
            borderWidth: 1,
            borderColor: '#1e1f24',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>

            {/* Left: stats */}
            <View>
              <Text
                style={{ fontFamily: 'Inter_400Regular', fontSize: 9, color: '#555', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}
              >
                Followers
              </Text>
              <Text style={{ fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 36, color: '#F8F9FA', lineHeight: 36 }}>
                {formatFollowers(dashboard.xFollowers)}
              </Text>
              {/* Delta pill — static label; real weekly delta requires Twitter API v2 (future phase) */}
              <View
                style={{
                  flexDirection: 'row', alignItems: 'center', marginTop: 8, alignSelf: 'flex-start',
                  backgroundColor: 'rgba(138,154,134,0.12)',
                  borderWidth: 1, borderColor: 'rgba(138,154,134,0.2)',
                  borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3,
                }}
              >
                <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 10, color: '#8A9A86' }}>↑ Growing</Text>
              </View>
            </View>

            {/* Right: avatar, username, tier */}
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              {dashboard.avatarUrl && !avatarError ? (
                <Image
                  source={{ uri: dashboard.avatarUrl }}
                  style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: '#D4AF37' }}
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <AvatarPlaceholder initial={initial} />
              )}
              <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: '#D4AF37' }}>
                @{dashboard.xUsername ?? '—'}
              </Text>
              {dashboard.tier === 'pro' ? (
                <View style={{ backgroundColor: '#D4AF37', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2 }}>
                  <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 9, color: '#0B0C10', textTransform: 'uppercase', letterSpacing: 0.5 }}>PRO</Text>
                </View>
              ) : (
                <View style={{ backgroundColor: '#1a1b20', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: '#2a2b30' }}>
                  <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 9, color: '#555', textTransform: 'uppercase', letterSpacing: 0.5 }}>FREE</Text>
                </View>
              )}
            </View>
          </View>

          {/* Trend bar — decorative gradient; replace with real sparkline when react-native-svg is added */}
          <LinearGradient
            colors={['transparent', 'rgba(212,175,55,0.35)', 'rgba(212,175,55,0.6)', 'rgba(212,175,55,0.35)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ height: 1.5, marginTop: 16, borderRadius: 2 }}
          />
        </View>

        {/* ------------------------------------------------------------------ */}
        {/* Quick Actions                                                        */}
        {/* ------------------------------------------------------------------ */}
        <View style={{ marginHorizontal: 12, marginBottom: 12 }}>
          <Text
            style={{ fontFamily: 'Inter_400Regular', fontSize: 9, color: '#444', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}
          >
            Quick Access
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(
              [
                { label: 'Workspace', sub: 'Manage projects', route: '/(tabs)/workspace', icon: '✏️' },
                { label: 'Studio',    sub: 'Create content',  route: '/(tabs)/studio',    icon: '🎬' },
              ] as const
            ).map(({ label, sub, route, icon }) => (
              <TouchableOpacity
                key={label}
                style={{
                  flex: 1,
                  backgroundColor: '#141519',
                  borderRadius: 14,
                  padding: 14,
                  borderWidth: 1,
                  borderColor: '#1e1f24',
                }}
                onPress={() => router.push(route as any)}
              >
                <View
                  style={{
                    width: 28, height: 28, borderRadius: 8,
                    backgroundColor: 'rgba(212,175,55,0.1)',
                    borderWidth: 1, borderColor: 'rgba(212,175,55,0.15)',
                    alignItems: 'center', justifyContent: 'center',
                    marginBottom: 8,
                  }}
                >
                  <Text style={{ fontSize: 14 }}>{icon}</Text>
                </View>
                <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: '#F8F9FA', marginBottom: 2 }}>
                  {label}
                </Text>
                <Text style={{ fontFamily: 'Inter_300Light', fontSize: 9, color: '#555' }}>
                  {sub} →
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ------------------------------------------------------------------ */}
        {/* Activity Feed                                                        */}
        {/* ------------------------------------------------------------------ */}
        <View style={{ marginHorizontal: 12, marginBottom: 40 }}>
          <Text
            style={{ fontFamily: 'Inter_400Regular', fontSize: 9, color: '#444', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}
          >
            What's New
          </Text>

          {notifications.length === 0 ? (
            <Text
              style={{ fontFamily: 'Inter_300Light', fontSize: 12, color: '#555', textAlign: 'center', paddingVertical: 24 }}
            >
              No activity yet
            </Text>
          ) : (
            notifications.map((notif, index) => {
              const iconStyle = NOTIF_ICON_STYLE[notif.type];
              return (
                <View
                  key={notif.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 10,
                    paddingVertical: 10,
                    borderBottomWidth: index < notifications.length - 1 ? 1 : 0,
                    borderBottomColor: '#111215',
                  }}
                >
                  {/* Icon square */}
                  <View
                    style={{
                      width: 28, height: 28, borderRadius: 8,
                      backgroundColor: iconStyle.bg,
                      borderWidth: 1, borderColor: iconStyle.border,
                      alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Text style={{ fontSize: 12 }}>{NOTIF_ICON[notif.type]}</Text>
                  </View>

                  {/* Text */}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: '#F8F9FA', marginBottom: 2 }}>
                      {notifTitle(notif)}
                    </Text>
                    <Text style={{ fontFamily: 'Inter_300Light', fontSize: 10, color: '#555' }}>
                      {notifBody(notif)}
                    </Text>
                  </View>

                  {/* Time */}
                  <Text style={{ fontFamily: 'Inter_300Light', fontSize: 9, color: '#444', flexShrink: 0, paddingTop: 2 }}>
                    {timeAgo(notif.created_at)}
                  </Text>
                </View>
              );
            })
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
