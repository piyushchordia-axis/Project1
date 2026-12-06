import { lazy, Suspense } from 'react';
import type { RoomPlayer } from '@workspace/api-client-react';
import { GAMES, gameName, useT, triLang } from '@/lib/i18n';
import { Countdown } from '@/components/bits';
import type { Ctx, Props, V } from './shared';
import { trLoose } from '../../../../packages/tokens/src/regional-core';

const families = {
  secret: lazy(() => import('./secret')),
  social: lazy(() => import('./social')),
  quiz: lazy(() => import('./quiz')),
  table: lazy(() => import('./table')),
  writing: lazy(() => import('./writing')),
  expansion: lazy(() => import('./expansion')),
};
const MysteryPanel = lazy(() => import('./bigger').then(m => ({ default: m.MysteryPanel })));
const SantaPanel = lazy(() => import('./bigger').then(m => ({ default: m.SantaPanel })));
const BIG: Record<string, [string, string]> = { mystery: ['Mystery Night', 'रहस्य की रात'], santa: ['Secret Santa', 'सीक्रेट सांता'] };

export default function GamePanel(props: Props) {
  const { lang, t } = useT();
  const g = props.snap.game as unknown as V;
  const gameId = 'gameId' in g && g.gameId ? g.gameId : 'imposter';
  const info = GAMES.find(x => x.id === gameId);
  const find = (id?: string | null) => (id ? props.snap.players.find(p => p.id === id) ?? (g.players.find(p => p.id === id) as RoomPlayer | undefined) : undefined);
  const ctx: Ctx = { ...props, me: props.snap.you, find, act: a => props.dispatch({ type: 'action', action: a }) };
  const Family = info ? families[info.family] : null;
  const showRound = typeof g.rounds === 'number' && g.rounds > 1 && g.phase !== 'results';
  return (
    <div className="card overflow-hidden" data-testid={`panel-game-${gameId}`}>
      <div className="px-5 pt-5 pb-4 flex items-start gap-3" style={{ background: 'linear-gradient(150deg, rgba(139,92,246,.22), rgba(236,72,153,.1) 60%, transparent)' }}>
        <div className="flex-1 min-w-0">
          <div className="eyebrow">{t('game')}{showRound ? ` · ${t('round')} ${Math.min(g.round, g.rounds)}/${g.rounds}` : ''}</div>
          <h2 className="font-display text-3xl font-extrabold leading-tight">{BIG[gameId] ? (lang === 'hi' ? BIG[gameId][1] : trLoose(lang, BIG[gameId][0])) : gameName(gameId, lang)}</h2>
        </div>
        <Countdown deadline={g.phase === 'results' ? null : g.deadline} />
      </div>
      <div className="p-5 pt-2">
        {info && <details className="mb-3"><summary className="faint text-[13px] cursor-pointer select-none" data-testid="toggle-rules">{lang === 'hi' ? 'नियम' : trLoose(lang, 'Rules')}</summary><p className="muted text-[14px] mt-1 leading-snug">{info.rules[triLang(lang)]}</p></details>}
        {gameId === 'mystery' || gameId === 'santa' ? (
          <Suspense fallback={<div className="skeleton h-48" />}>
            {gameId === 'mystery' ? <MysteryPanel v={g} c={ctx} /> : <SantaPanel v={g} c={ctx} />}
          </Suspense>
        ) : Family ? (
          <Suspense fallback={<div className="skeleton h-48" />}>
            <Family id={gameId} v={g} c={ctx} />
          </Suspense>
        ) : <p className="muted">{g.phase}</p>}
      </div>
    </div>
  );
}
