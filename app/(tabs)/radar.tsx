import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { signOut } from '../../lib/auth';
// NOTE: Some imports above are pre-staged for Tasks 3–6 sub-components.

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Gender = 'f' | 'm' | 'couple' | 'nb';
type ContentOrientation = 'straight' | 'gay' | 'bi' | 'lesbian';

// Own profile — fetched for suggestion ranking only
type OwnProfile = {
  x_username: string | null;
  x_followers: number;
  tier: 'free' | 'pro';
  gender: Gender | null;
  content_orientation: ContentOrientation | null;
};

// Other creators — fetched for display
type CreatorProfile = {
  id: string;
  x_username: string | null;
  x_followers: number;
  tier: 'free' | 'pro';
  is_verified: boolean;
  gender: Gender | null;
  content_orientation: ContentOrientation | null;
};

// ---------------------------------------------------------------------------
// Utility functions (duplicated here — no shared util file in this phase)
// ---------------------------------------------------------------------------

function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function genderLabel(g: Gender): string {
  if (g === 'f') return 'Female';
  if (g === 'm') return 'Male';
  if (g === 'couple') return 'Couple';
  if (g === 'nb') return 'Non-binary';
  return 'Unknown'; // exhaustiveness guard
}

function orientationLabel(o: ContentOrientation): string {
  if (o === 'straight') return 'Straight';
  if (o === 'gay') return 'Gay';
  if (o === 'bi') return 'Bi';
  if (o === 'lesbian') return 'Lesbian';
  return 'Unknown'; // exhaustiveness guard
}

// ---------------------------------------------------------------------------
// Suggestion ranking
// ---------------------------------------------------------------------------
// Returns up to 5 suggested creators.
// Algorithm:
//   1. Filter by same tier → tierFiltered
//   2. If own gender is 'f'|'m' and own orientation is set, apply compatibility
//      filter → compatFiltered. Otherwise use tierFiltered directly.
//   3. If compatFiltered < 5 results, fall back to tierFiltered.
//   4. Sort by |x_followers - own.x_followers| ascending, take first 5.
// Candidates with null gender/orientation always pass the filter.
// PRECONDITION: allRows must not include the current user's own profile row.
// The caller (fetchRadar) ensures this with .neq('id', userId) in the Supabase query.

function computeSuggested(allRows: CreatorProfile[], own: OwnProfile): CreatorProfile[] {
  const tierFiltered = allRows.filter(c => c.tier === own.tier);

  let compatFiltered: CreatorProfile[];

  const shouldFilter =
    own.gender !== null &&
    own.content_orientation !== null &&
    own.gender !== 'couple' &&
    own.gender !== 'nb';

  if (shouldFilter) {
    compatFiltered = tierFiltered.filter(c => {
      // Creators who haven't set their profile always pass
      if (c.gender === null || c.content_orientation === null) return true;
      if (own.gender === 'f' && own.content_orientation === 'straight') return c.gender === 'm';
      if (own.gender === 'f' && own.content_orientation === 'lesbian') return c.gender === 'f';
      if (own.gender === 'f' && own.content_orientation === 'bi') return true;
      if (own.gender === 'm' && own.content_orientation === 'straight') return c.gender === 'f';
      if (own.gender === 'm' && own.content_orientation === 'gay') return c.gender === 'm';
      if (own.gender === 'm' && own.content_orientation === 'bi') return true;
      return false;
    });
    // Relax if too few results
    if (compatFiltered.length < 5) compatFiltered = tierFiltered;
  } else {
    compatFiltered = tierFiltered;
  }

  return [...compatFiltered]
    .sort((a, b) =>
      Math.abs(a.x_followers - own.x_followers) - Math.abs(b.x_followers - own.x_followers)
    )
    .slice(0, 5);
}

// ---------------------------------------------------------------------------
// Sub-components (defined below in Tasks 3 and 4)
// ---------------------------------------------------------------------------

// Placeholder export — will be replaced in Task 6
export default function RadarScreen() {
  return <View className="flex-1 bg-obsidian" />;
}
