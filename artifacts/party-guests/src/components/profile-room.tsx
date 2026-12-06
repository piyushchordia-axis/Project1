import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { UserRound, X } from 'lucide-react';
import type { PartyRoomSnapshot } from '@workspace/api-client-react';
import type { Dispatch } from '@/hooks/use-room';
import { useProfileSession } from '@/lib/profile-auth';
import { useTr } from '@/lib/i18n';
import { track } from '@/lib/analytics';

const ProfileFlow = lazy(() => import('@/components/profile-flow'));
const offerKey = (nightId: string) => `pn-profile-offer:${nightId}`;

/** In-room profile entry + one-time-per-night offer. Never during an active game or a Kids party. */
export function RoomProfile({ snap, dispatch, table }: { snap: PartyRoomSnapshot; dispatch: Dispatch; table: boolean }) {
  const tr = useTr();
  const session = useProfileSession();
  const me = snap.players.find(p => p.id === snap.you);
  const phase = (snap.game as { phase?: string } | null)?.phase;
  const tournament=snap.tournament as {bracket?:{champion?:string};currentRoundId?:string}|undefined;
  const active = !!snap.game && (phase !== 'results'||!!(tournament?.currentRoundId===(snap.game as {roundId?:string}).roundId&&!tournament?.bracket?.champion));
  const kids = !!snap.kidsMode;
  const [open, setOpen] = useState(false);
  const [offerGone, setOfferGone] = useState(() => !snap.nightId || !!localStorage.getItem(offerKey(snap.nightId)));

  // Close the modal the moment a game starts; never auto-resume auth mid-game.
  useEffect(() => { if (active) setOpen(false); }, [active]);
  useEffect(() => { setOfferGone(!snap.nightId || !!localStorage.getItem(offerKey(snap.nightId))); }, [snap.nightId]);

  const atSafeMoment = !active && (phase === 'results' || !!snap.nightEnded);
  const showOffer = !table && !kids && !session && !offerGone && atSafeMoment && !!snap.nightId;
  const offered = useRef<string | null>(null);
  useEffect(() => {
    if (!showOffer || offered.current === snap.nightId) return;
    offered.current = snap.nightId ?? null;
    try { localStorage.setItem(offerKey(snap.nightId!), 'offered'); } catch { /* storage blocked */ }
    track('guest_login_offered', { mode: 'room' });
  }, [showOffer, snap.nightId]);

  // Link this seat to the profile only at safe moments; server sync is idempotent.
  const linked = useRef<string | null>(null);
  const dispatchRef = useRef(dispatch); dispatchRef.current = dispatch;
  useEffect(() => {
    if (!session || active || kids || table) return;
    const k = `${snap.code}:${snap.you}:${session.uid}:${snap.ledger.length}`;
    if (linked.current === k) return;
    linked.current = k;
    void dispatchRef.current({ type: 'linkProfile', accountToken: session.token }).then(ok => { if (!ok) linked.current = null; });
  }, [session, active, kids, table, snap.code, snap.you,snap.ledger.length]);

  if (kids || table) return null;
  const dismiss = () => { if (snap.nightId) try { localStorage.setItem(offerKey(snap.nightId), 'dismissed'); } catch { /* storage blocked */ } setOfferGone(true); track('guest_login_dismissed', { mode: 'room' }); };

  return (
    <>
      {session&&!active&&snap.profileSyncPending&&<section className="card p-4" role="alert">
        <p>{tr('Your game is saved here, but profile stats could not sync.','आपका खेल यहाँ सहेजा गया है, लेकिन प्रोफ़ाइल आँकड़े सिंक नहीं हुए।','Game yahan save hai, profile stats sync nahi hue.')}</p>
        <button className="btn btn-ghost" onClick={()=>void dispatch({type:'linkProfile',accountToken:session.token})}>{tr('Retry','फिर कोशिश करें','Retry')}</button>
      </section>}
      {showOffer && (
        <section className="card p-5 rise" data-testid="section-profile-offer">
          <p className="font-display text-xl font-bold">{tr('Save your name and stats for next time', 'अगली बार के लिए नाम और आँकड़े सहेजें', 'Agli baar ke liye naam aur stats save karo')}</p>
          <p className="muted text-[15px] mt-1">{tr('Optional, takes a minute. You can keep playing as a guest.', 'वैकल्पिक, एक मिनट लगता है। मेहमान की तरह खेलते रह सकते हैं।', 'Optional, ek minute lagta hai. Guest ki tarah khelte reh sakte ho.')}</p>
          <div className="flex gap-2 mt-3">
            <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)} data-testid="button-offer-save">{tr('Save my profile', 'मेरी प्रोफ़ाइल सहेजें', 'Meri profile save karo')}</button>
            <button className="btn btn-ghost btn-sm" onClick={dismiss} data-testid="button-offer-dismiss">{tr('Not now', 'अभी नहीं', 'Abhi nahi')}</button>
          </div>
        </section>
      )}
      {!session && (
        <div className="flex flex-col items-center gap-1">
          <button className="btn btn-ghost btn-sm" disabled={active} onClick={() => setOpen(true)} data-testid="button-menu-profile"><UserRound size={14} /> {tr('Save my profile', 'मेरी प्रोफ़ाइल सहेजें', 'Meri profile save karo')}</button>
          {active && <span className="faint text-[12px]" data-testid="text-profile-blocked">{tr('Available after this game ends.', 'इस खेल के बाद उपलब्ध।', 'Is game ke baad available.')}</span>}
        </div>
      )}
      {open && !active && (
        <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center p-3" style={{ background: 'rgba(5,5,12,.7)' }} role="dialog" aria-modal="true" aria-label={tr('Save my profile', 'मेरी प्रोफ़ाइल सहेजें', 'Meri profile save karo')}>
          <div className="card p-5 w-full max-w-md max-h-[90dvh] overflow-y-auto rise">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display text-xl font-bold">{tr('Save my profile', 'मेरी प्रोफ़ाइल सहेजें', 'Meri profile save karo')}</span>
              <button className="btn btn-ghost btn-sm !px-2.5" onClick={() => setOpen(false)} aria-label={tr('Close', 'बंद करें', 'Band karo')} data-testid="button-profile-close"><X size={16} /></button>
            </div>
            <Suspense fallback={<div className="skeleton h-48" />}>
              <ProfileFlow name={me?.name ?? localStorage.getItem('pn-name') ?? ''} emoji={me?.emoji ?? localStorage.getItem('pn-emoji') ?? ''} onDone={() => setOpen(false)} />
            </Suspense>
          </div>
        </div>
      )}
    </>
  );
}
