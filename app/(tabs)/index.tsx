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
  }
}

function notifBody(n: Notification): string {
  switch (n.type) {
    case 'welcome': return n.body;
    case 'collab_request': return n.actor_handle ? `@${n.actor_handle} wants to collaborate` : n.body;
    case 'new_member': return n.body;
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
  return <View />;
}
