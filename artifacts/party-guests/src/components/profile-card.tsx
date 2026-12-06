import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Trash2 } from 'lucide-react';
import { deletePartyAccount, getGuestProfile, type PhoneLogin } from '@workspace/api-client-react';
import { profileHeaders, saveProfileSession } from '@/lib/profile-auth';
import { errorText } from '@/lib/seats';
import { useTr } from '@/lib/i18n';
import { Avatar, Confirm } from '@/components/bits';

export const guestProfileKey = (uid: string) => ['guest-profile', uid] as const;

export function useGuestProfile(session: PhoneLogin | null) {
  return useQuery({
    queryKey: guestProfileKey(session?.uid ?? ''),
    queryFn: () => getGuestProfile(profileHeaders(session!.token)),
    enabled: !!session, retry: 1, staleTime: 30_000,
  });
}

/** Signed-in profile summary with sign out and server-side deletion. */
export function ProfileCard({ session }: { session: PhoneLogin }) {
  const tr = useTr();
  const qc = useQueryClient();
  const q = useGuestProfile(session);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const del = async () => {
    setDeleting(false); setBusy(true); setErr('');
    try { await deletePartyAccount(profileHeaders(session.token)); qc.removeQueries({ queryKey: guestProfileKey(session.uid) }); saveProfileSession(null); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <section className="card p-5" data-testid="section-profile-card">
      <div className="eyebrow">{tr('Your profile', 'आपकी प्रोफ़ाइल', 'Aapki profile')}</div>
      {q.isLoading ? <div className="skeleton h-20 mt-3" /> : q.isError ? (
        <div className="mt-3">
          <p className="text-[15px] font-semibold" style={{ color: 'var(--red)' }} role="alert" data-testid="text-profile-load-error">{tr('Could not load your profile.', 'प्रोफ़ाइल लोड नहीं हुई।', 'Profile load nahi hui.')} {errorText(q.error)}</p>
          <button className="btn btn-ghost btn-sm mt-2" onClick={() => void q.refetch()} data-testid="button-profile-retry"><RefreshCw size={14} /> {tr('Retry', 'फिर कोशिश', 'Retry')}</button>
        </div>
      ) : q.data && (
        <div className="flex items-center gap-3 mt-3">
          <Avatar p={{ emoji: q.data.emoji, color: '#8B5CF6' }} size={52} />
          <div className="flex-1 min-w-0">
            <div className="font-display text-xl font-bold truncate" data-testid="text-profile-name">{q.data.name}</div>
            <div className="faint text-[13px]" data-testid="text-profile-stats">{q.data.games} {tr('games', 'खेल', 'games')} · {q.data.wins} {tr('wins', 'जीत', 'wins')} · {q.data.points} {tr('points', 'अंक', 'points')}</div>
          </div>
        </div>
      )}
      {err && <p className="mt-3 text-[15px] font-semibold" style={{ color: 'var(--red)' }} role="alert" data-testid="text-profile-delete-error">{err}</p>}
      <div className="flex flex-wrap gap-2 mt-4">
        <button className="btn btn-ghost btn-sm" onClick={() => saveProfileSession(null)} data-testid="button-sign-out">{tr('Sign out on this phone', 'इस फ़ोन पर साइन-आउट', 'Is phone pe sign out')}</button>
        <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => setDeleting(true)} data-testid="button-delete-profile"><Trash2 size={14} /> {tr('Delete profile', 'प्रोफ़ाइल मिटाएँ', 'Profile delete karo')}</button>
      </div>
      <Confirm open={deleting} danger title={tr('Delete your profile?', 'अपनी प्रोफ़ाइल मिटाएँ?', 'Profile delete karein?')}
        body={tr('This deletes your saved name, avatar and stats from our server and signs you out here. Your anonymous seat in a room stays, and results already shared in the current party history remain with that party.', 'इससे सर्वर से आपका सहेजा नाम, अवतार और आँकड़े मिटेंगे और यहाँ साइन-आउट होगा। रूम में आपकी अनाम सीट बनी रहेगी, और मौजूदा पार्टी इतिहास में साझा नतीजे उसी पार्टी के पास रहेंगे।', 'Isse server se aapka naam, avatar aur stats delete honge aur yahan sign out hoga. Room mein anonymous seat rahegi, aur current party history ke shared results us party ke paas rahenge.')}
        confirmLabel={tr('Delete profile', 'प्रोफ़ाइल मिटाएँ', 'Profile delete karo')} onCancel={() => setDeleting(false)} onConfirm={() => void del()} />
    </section>
  );
}
