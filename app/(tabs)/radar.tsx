import { useEffect, useRef, useState } from 'react';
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

function formatHandle(username: string | null): string {
  if (!username) return '@unknown';
  return username.startsWith('@') ? username : `@${username}`;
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
// AvatarPlaceholder
// ---------------------------------------------------------------------------
// size prop is required — three sizes used: 56px (modal), 32px (card), 26px (row)

type AvatarPlaceholderProps = { username: string | null; size: number };

function AvatarPlaceholder({ username, size }: AvatarPlaceholderProps) {
  const initial = username
    ? username.replace('@', '').charAt(0).toUpperCase()
    : '?';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: '#D4AF37',
        backgroundColor: '#0B0C10',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#D4AF37', fontWeight: '600', fontSize: size * 0.4 }}>
        {initial}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// CategoryTag
// ---------------------------------------------------------------------------
// Renders gender + orientation as small pills. Omits any pill whose value is null.

type CategoryTagProps = { gender: Gender | null; orientation: ContentOrientation | null };

function CategoryTag({ gender, orientation }: CategoryTagProps) {
  if (!gender && !orientation) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
      {gender && (
        <View style={{ backgroundColor: '#1a1b21', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 }}>
          <Text numberOfLines={1} style={{ color: '#F8F9FA', fontSize: 10 }}>{genderLabel(gender)}</Text>
        </View>
      )}
      {orientation && (
        <View style={{ backgroundColor: '#1a1b21', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 }}>
          <Text numberOfLines={1} style={{ color: '#F8F9FA', fontSize: 10 }}>{orientationLabel(orientation)}</Text>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// CreatorCard (used in horizontal suggested strip)
// ---------------------------------------------------------------------------

type CreatorCardProps = { creator: CreatorProfile; onPress: () => void };

function CreatorCard({ creator, onPress }: CreatorCardProps) {
  const handle = formatHandle(creator.x_username);
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ width: 80, backgroundColor: '#1a1b21', borderRadius: 12, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 6 }}
    >
      <AvatarPlaceholder username={handle} size={32} />
      <Text
        numberOfLines={1}
        style={{ color: '#F8F9FA', fontSize: 9, marginTop: 5 }}
      >
        {handle}
      </Text>
      <Text style={{ color: '#F8F9FA', opacity: 0.5, fontSize: 8 }}>
        {formatFollowers(creator.x_followers)}
      </Text>
      {creator.tier === 'pro' && (
        <View style={{ backgroundColor: '#D4AF37', borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1, marginTop: 3 }}>
          <Text style={{ color: '#0B0C10', fontSize: 7, fontWeight: '700' }}>PRO</Text>
        </View>
      )}
      <CategoryTag gender={creator.gender} orientation={creator.content_orientation} />
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// CreatorRow (used in browse list)
// ---------------------------------------------------------------------------
// Tapping anywhere on the row (including either button) opens the modal.
// The '+ Collab' button does NOT send directly — sending always happens in CollabModal.

type CreatorRowProps = {
  creator: CreatorProfile;
  sent: boolean;
  onPress: () => void;
};

function CreatorRow({ creator, sent, onPress }: CreatorRowProps) {
  const handle = formatHandle(creator.x_username);
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e1f24' }}
    >
      <AvatarPlaceholder username={handle} size={26} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: '#F8F9FA', fontSize: 10 }}>{handle}</Text>
        <Text style={{ color: '#F8F9FA', opacity: 0.5, fontSize: 9, marginTop: 1 }}>
          {formatFollowers(creator.x_followers)} followers{creator.tier === 'pro' ? ' · PRO' : ''}
        </Text>
        <CategoryTag gender={creator.gender} orientation={creator.content_orientation} />
      </View>
      <TouchableOpacity
        onPress={(e) => { e.stopPropagation(); onPress(); }}
        style={
          sent
            ? { borderWidth: 1, borderColor: '#8A9A86', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginLeft: 8 }
            : { backgroundColor: '#D4AF37', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginLeft: 8 }
        }
      >
        <Text style={sent ? { color: '#8A9A86', fontSize: 9, fontWeight: '600' } : { color: '#0B0C10', fontSize: 9, fontWeight: '600' }}>
          {sent ? 'Requested ✓' : '＋ Collab'}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// CollabModal
// ---------------------------------------------------------------------------
// Visible when `creator` is non-null.
// Backdrop tap and Cancel both call onClose.
// onSend is called when "Request Collab" is pressed (not from the row).

type CollabModalProps = {
  creator: CreatorProfile | null;
  sent: boolean;
  sending: boolean;
  modalError: string | null;
  onClose: () => void;
  onSend: () => void;
};

function CollabModal({ creator, sent, sending, modalError, onClose, onSend }: CollabModalProps) {
  if (!creator) return null;
  const handle = formatHandle(creator.x_username);
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <TouchableOpacity
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(11,12,16,0.88)' }}
        activeOpacity={1}
        onPress={onClose}
      >
        {/* Inner card: stop propagation so tapping inside doesn't close */}
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={{ width: 288, borderRadius: 20, padding: 28, alignItems: 'center', backgroundColor: '#13141a' }}
        >
          <AvatarPlaceholder username={handle} size={56} />
          <Text
            style={{ color: '#F8F9FA', fontSize: 18, marginTop: 12, fontFamily: 'PlayfairDisplay_600SemiBold' }}
          >
            {handle}
          </Text>
          <Text style={{ color: '#F8F9FA', opacity: 0.5, fontSize: 12, marginTop: 4 }}>
            {formatFollowers(creator.x_followers)} followers{creator.tier === 'pro' ? ' · PRO' : ''}
          </Text>
          <CategoryTag gender={creator.gender} orientation={creator.content_orientation} />

          {/* Request Collab button */}
          <TouchableOpacity
            onPress={onSend}
            disabled={sent || sending}
            style={[
              { width: '100%', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
              sent
                ? { borderWidth: 1, borderColor: '#8A9A86' }
                : sending
                ? { backgroundColor: '#D4AF37', opacity: 0.55 }
                : { backgroundColor: '#D4AF37' },
            ]}
          >
            {sending ? (
              <ActivityIndicator color="#0B0C10" />
            ) : (
              <Text style={sent ? { color: '#8A9A86', fontWeight: '600' } : { color: '#0B0C10', fontWeight: '600' }}>
                {sent ? 'Requested ✓' : 'Request Collab'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Modal-level insert error — separate from full-screen error state */}
          {modalError && (
            <Text style={{ color: '#CF6679', fontSize: 12, marginTop: 8, textAlign: 'center' }}>
              {modalError}
            </Text>
          )}

          <TouchableOpacity onPress={onClose} style={{ marginTop: 14 }}>
            <Text style={{ color: '#F8F9FA', opacity: 0.35, fontSize: 13 }}>Cancel</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// RadarScreen
// ---------------------------------------------------------------------------

export default function RadarScreen() {
  const [suggested, setSuggested] = useState<CreatorProfile[]>([]);
  // allCreators excludes suggested IDs — computed in fetchRadar after suggestion ranking
  const [allCreators, setAllCreators] = useState<CreatorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);               // full-screen fetch error
  const [selected, setSelected] = useState<CreatorProfile | null>(null); // modal target
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set()); // session-only, not persisted
  const [sendingRequest, setSendingRequest] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);     // modal insert error
  const [ownUsername, setOwnUsername] = useState<string | null>(null);   // for collab request body

  const fetchingRef = useRef(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetchRadar();
  }, []); // intentionally run once on mount

  // fetchRadar: session guard → own profile → all other creators → compute suggestions
  async function fetchRadar() {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setLoading(true);
    setError(null);
    setSendingRequest(false);
    setModalError(null);
    try {
      // Step 1: session guard
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !session.user) {
        await signOut();
        return; // onAuthStateChange in _layout.tsx handles redirect to /(auth)
      }
      const userId = session.user.id;

      // Step 2: own profile (for suggestion ranking)
      // Failure or zero rows → degrade to browse-only (not a full error)
      let ownProfile: OwnProfile | null = null;
      const { data: ownData, error: ownError } = await supabase
        .from('profiles')
        .select('x_username, x_followers, tier, gender, content_orientation')
        .eq('id', userId)
        .single();

      if (!ownError && ownData) {
        ownProfile = {
          x_username: ownData.x_username ?? null,
          x_followers: ownData.x_followers ?? 0,
          tier: (ownData.tier === 'free' || ownData.tier === 'pro') ? ownData.tier : 'free',
          gender: (ownData.gender === 'f' || ownData.gender === 'm' || ownData.gender === 'couple' || ownData.gender === 'nb')
            ? ownData.gender : null,
          content_orientation: (ownData.content_orientation === 'straight' || ownData.content_orientation === 'gay'
            || ownData.content_orientation === 'bi' || ownData.content_orientation === 'lesbian')
            ? ownData.content_orientation : null,
        };
        setOwnUsername(
          ownProfile.x_username
            ? ownProfile.x_username.replace(/^@/, '')
            : null
        );
      }
      // If ownError or no data: ownProfile stays null → suggested will be empty

      // Step 3: all other creators (ordered by followers desc, limit 50)
      const { data: allData, error: allError } = await supabase
        .from('profiles')
        .select('id, x_username, x_followers, tier, is_verified, gender, content_orientation')
        .neq('id', userId)
        .order('x_followers', { ascending: false })
        .limit(50);

      if (allError || !allData) {
        setError('Failed to load creators. Tap to retry.');
        fetchingRef.current = false;
        setLoading(false);
        return;
      }

      // Map raw DB rows to typed CreatorProfile — equality-check casts (not `as`)
      const allRows: CreatorProfile[] = allData.map(row => ({
        id: row.id,
        x_username: row.x_username ?? null,
        x_followers: row.x_followers ?? 0,
        is_verified: row.is_verified ?? false,
        tier: (row.tier === 'free' || row.tier === 'pro') ? row.tier : 'free',
        gender: (row.gender === 'f' || row.gender === 'm' || row.gender === 'couple' || row.gender === 'nb')
          ? row.gender : null,
        content_orientation: (row.content_orientation === 'straight' || row.content_orientation === 'gay'
          || row.content_orientation === 'bi' || row.content_orientation === 'lesbian')
          ? row.content_orientation : null,
      }));

      // Compute suggestions then exclude those IDs from the browse list
      const suggestedList = ownProfile ? computeSuggested(allRows, ownProfile) : [];
      const suggestedIds = new Set(suggestedList.map(s => s.id));
      const browseList = allRows.filter(r => !suggestedIds.has(r.id));

      setSuggested(suggestedList);
      setAllCreators(browseList);
      fetchingRef.current = false;
      setLoading(false);
    } catch {
      fetchingRef.current = false;
      setError('Something went wrong. Tap to retry.');
      setLoading(false);
    }
  }

  // handleSendRequest: inserts a collab_request notification for the selected creator
  async function handleSendRequest() {
    const target = selected;  // snapshot before first await
    if (!target) return;
    if (!ownUsername) {
      setModalError('Profile not loaded. Please go back and retry.');
      return;
    }
    setSendingRequest(true);
    setModalError(null);

    // MVP: actor_handle is client-supplied and not server-validated (matches migration comment)
    const { error: insertError } = await supabase.from('notifications').insert({
      user_id: target.id,
      type: 'collab_request',
      actor_handle: ownUsername,
      body: `@${ownUsername} wants to collaborate with you`,
    });

    if (insertError) {
      setModalError('Failed to send request. Try again.');
      setSendingRequest(false);
      return;
    }

    // Success: close modal, clear modal error, mark as sent in session state
    const sentId = target.id;
    setSelected(null);
    setModalError(null);
    setSentRequests(prev => new Set(prev).add(sentId));
    setSendingRequest(false);
  }

  function dismissModal() {
    setSelected(null);
    setModalError(null);
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  // Loading state
  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0C10', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#D4AF37" size="large" />
      </SafeAreaView>
    );
  }

  // Full-screen error state (only when all-creators fetch fails)
  if (error) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0C10', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
        <Text style={{ color: '#F8F9FA', textAlign: 'center', marginBottom: 20, opacity: 0.7 }}>{error}</Text>
        <TouchableOpacity
          onPress={fetchRadar}
          style={{ backgroundColor: '#D4AF37', borderRadius: 12, paddingHorizontal: 28, paddingVertical: 12 }}
        >
          <Text style={{ color: '#0B0C10', fontWeight: '600' }}>Retry</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isEmpty = suggested.length === 0 && allCreators.length === 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0C10' }}>
      <ScrollView
        style={{ flex: 1, paddingHorizontal: 16 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Screen header */}
        <Text style={{ color: '#F8F9FA', fontSize: 22, marginTop: 16, marginBottom: 16, fontFamily: 'PlayfairDisplay_600SemiBold' }}>
          Radar
        </Text>

        {/* Empty state — no other creators exist yet */}
        {isEmpty && (
          <View style={{ alignItems: 'center', marginTop: 80 }}>
            <Text style={{ color: '#F8F9FA', opacity: 0.35, textAlign: 'center' }}>
              No creators yet — check back soon
            </Text>
          </View>
        )}

        {!isEmpty && (
          <>
            {/* Suggested strip — only shown when suggestion ranking produced results */}
            {suggested.length > 0 && (
              <View style={{ marginBottom: 24 }}>
                <Text style={{ color: '#D4AF37', fontSize: 10, letterSpacing: 1.2, marginBottom: 12 }}>
                  ✦ SUGGESTED FOR YOU
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {suggested.map(creator => (
                    <CreatorCard
                      key={creator.id}
                      creator={creator}
                      onPress={() => setSelected(creator)}
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Browse list — all creators excluding suggested */}
            {allCreators.length > 0 && (
              <View>
                <Text style={{ color: '#F8F9FA', opacity: 0.35, fontSize: 10, letterSpacing: 1.2, marginBottom: 4 }}>
                  ALL CREATORS
                </Text>
                {allCreators.map(creator => (
                  <CreatorRow
                    key={creator.id}
                    creator={creator}
                    sent={sentRequests.has(creator.id)}
                    onPress={() => setSelected(creator)}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Collab modal — shown when a creator is selected */}
      <CollabModal
        creator={selected}
        sent={selected ? sentRequests.has(selected.id) : false}
        sending={sendingRequest}
        modalError={modalError}
        onClose={dismissModal}
        onSend={handleSendRequest}
      />
    </SafeAreaView>
  );
}
