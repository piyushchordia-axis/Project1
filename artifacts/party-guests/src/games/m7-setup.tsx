import { useEffect, useState } from 'react';
import type { PartyRoomSnapshot } from '@workspace/api-client-react';
import { advanceBracket, createBracket, type Bracket } from '../../../../packages/engine/src/next-games';
import { seededRng } from '../../../../packages/engine/src/types';
import { m7Copy } from '../../../../packages/tokens/src/m7-copy';
import { useT } from '@/lib/i18n';

export interface KnockoutSave {id?:string; bracket: Bracket; index: number; ids: string[]; done: string[] }
const key = (code: string) => `pn-ko-${code}`;
export function loadKnockout(code: string): KnockoutSave | null {
  try { const raw = localStorage.getItem(key(code)); return raw ? JSON.parse(raw) as KnockoutSave : null; } catch { return null; }
}
export function saveKnockout(code: string, k: KnockoutSave | null) { if (k) localStorage.setItem(key(code), JSON.stringify(k)); else localStorage.removeItem(key(code)); }
export const openMatch = (b: Bracket) => b.matches.findIndex(m => !m.winner);
export function matchConfig(k: KnockoutSave) {
  const m = k.bracket.matches[k.index]!;
  return { activeIds: [m.a, m.b!], teams: { [m.a]: 'A', [m.b!]: 'B' },...(k.id?{knockout:{id:k.id,ids:k.ids,bracket:k.bracket}}:{}) };
}
export { advanceBracket };

export type M7Extra = { config: Record<string, unknown>; ok: boolean; commit?: () => void };
type Mode = 'teams' | 'duel' | 'knockout';

/** Host-only extra options for Milestone 7 room games. */
export function M7Setup({ gameId, snap, onChange }: { gameId: string; snap: PartyRoomSnapshot; onChange: (x: M7Extra | null) => void }) {
  const { lang } = useT();
  const L = m7Copy(lang);
  const [mode, setMode] = useState<Mode>('teams');
  const [picked, setPicked] = useState<string[]>([]);
  const [teams, setTeams] = useState<Record<string, 'A' | 'B'>>({});
  const [steps, setSteps] = useState(6);
  const ids = snap.players.map(p => p.id);
  const live = picked.filter(id => ids.includes(id));
  const teamOf = (id: string, i: number) => teams[id] ?? (i < Math.ceil(ids.length / 2) ? 'A' : 'B');
  const teamMap = Object.fromEntries(ids.map((id, i) => [id, teamOf(id, i)]));
  const sig = JSON.stringify([gameId, mode, live, teamMap, steps, ids]);

  useEffect(() => {
    if (gameId === 'ulta') { onChange({ config: { steps }, ok: true }); return; }
    if (gameId !== 'handcricket') { onChange(null); return; }
    if (mode === 'teams') { onChange({ config: { teams: teamMap }, ok: new Set(Object.values(teamMap)).size === 2 }); return; }
    if (mode === 'duel') { onChange({ config: { activeIds: live, teams: live.length === 2 ? { [live[0]!]: 'A', [live[1]!]: 'B' } : {} }, ok: live.length === 2 }); return; }
    const pool = live.length >= 2 ? live : ids;
    if (pool.length < 2) { onChange({ config: {}, ok: false }); return; }
    const bracket = createBracket(snap.players.filter(p => pool.includes(p.id)), seededRng(Math.floor(Math.random() * 2 ** 31)));
    const save: KnockoutSave = { id:`knockout-${crypto.randomUUID()}`,bracket, index: openMatch(bracket), ids: pool, done: [] };
    onChange({ config: matchConfig(save), ok: true, commit: () => saveKnockout(snap.code, save) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  if (gameId === 'ulta') {
    return (
      <div className="mt-4">
        <div className="eyebrow">{L.steps}</div>
        <div className="flex gap-2 mt-2">{[2, 3, 4, 5, 6].map(n => <button key={n} className="chip" data-on={steps === n} onClick={() => setSteps(n)} data-testid={`button-steps-${n}`}>{n}</button>)}</div>
        <p className="faint text-[12px] mt-2">{L.noScores}</p>
      </div>
    );
  }
  if (gameId !== 'handcricket') return null;
  const modes: [Mode, string][] = [['teams', L.teamsMode], ['duel', L.oneVone], ['knockout', L.knockout]];
  const limit = mode === 'duel' ? 2 : 64;
  return (
    <div className="mt-4" data-testid="section-cricket-setup">
      <div className="eyebrow">{L.mode}</div>
      <div className="flex flex-wrap gap-2 mt-2">{modes.map(([m, l]) => <button key={m} className="chip" data-on={mode === m} onClick={() => { setMode(m); setPicked(p => p.slice(0, m === 'duel' ? 2 : 64)); }} data-testid={`button-cricket-${m}`}>{l}</button>)}</div>
      <p className="faint text-[12px] mt-2">{mode === 'knockout' ? L.knockoutSub : `${L.tieRule} ${L.timeoutRule}`} {L.soloSub}: {L.solo}</p>
      {mode === 'teams' ? (
        <div className="grid grid-cols-2 gap-2 mt-3">
          {(['A', 'B'] as const).map(t => (
            <div key={t} className="raised p-2">
              <div className="eyebrow mb-1" style={{ color: t === 'A' ? 'var(--pink)' : 'var(--cyan, #22d3ee)' }}>{L.team(t)}</div>
              {snap.players.filter(p => teamMap[p.id] === t).map(p => (
                <button key={p.id} className="chip w-full justify-start mb-1" onClick={() => setTeams(x => ({ ...x, [p.id]: t === 'A' ? 'B' : 'A' }))} data-testid={`button-team-${p.id}`}>
                  <span aria-hidden>{p.emoji}</span> {p.name}
                </button>
              ))}
            </div>
          ))}
          <p className="faint text-[12px] col-span-2">{L.tapTeam}</p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 mt-3">
          {snap.players.map(p => {
            const on = live.includes(p.id);
            return <button key={p.id} className="chip" data-on={on} aria-pressed={on} data-testid={`button-cricket-player-${p.id}`}
              onClick={() => setPicked(s => on ? s.filter(x => x !== p.id) : [...s.filter(x => ids.includes(x)), p.id].slice(-limit))}><span aria-hidden>{p.emoji}</span> {p.name}</button>;
          })}
        </div>
      )}
      {mode !== 'teams' && <p className="text-[12px] mt-2 font-semibold" style={{ color: 'var(--amber)' }}>{mode === 'duel' ? L.needTwo : L.needKnock}</p>}
    </div>
  );
}
