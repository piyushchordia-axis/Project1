import { useRef, useState, type PointerEvent } from 'react';
import { Eraser, Undo2 } from 'lucide-react';
import { DRAW_LIMITS, countPoints, round3, strokePath } from '../../../../packages/tokens/src/m7-copy';

export type Strokes = [number, number][][];

export function StrokeSvg({ strokes, className = '', testId, highlightLast }: { strokes: Strokes; className?: string; testId?: string; highlightLast?: boolean }) {
  return (
    <svg viewBox="0 0 1000 1000" className={`w-full aspect-square rounded-2xl ${className}`} style={{ background: '#F4EFE3' }} data-testid={testId}>
      {strokes.map((s, i) => <path key={i} d={strokePath(s, 1000, 1000)} fill="none" stroke={highlightLast && i === strokes.length - 1 ? '#EC4899' : '#14121F'} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}

/** Pointer drawing pad. Normalised 0..1 coords rounded to 3 decimals; ≤24 strokes, ≤1000 points, ≤200 per stroke. */
export function DrawBoard({ base = [], draft, setDraft, maxStrokes, disabled, labels }: {
  base?: Strokes; draft: Strokes; setDraft: (s: Strokes) => void; maxStrokes: number; disabled?: boolean;
  labels: { undo: string; clear: string; strokesLeft: (n: number) => string; pointsLeft: (n: number) => string };
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<[number, number][] | null>(null);
  const liveRef = useRef<[number, number][] | null>(null);
  const max = Math.min(maxStrokes, DRAW_LIMITS.strokes);
  const used = countPoints(draft);
  const can = !disabled && draft.length < max && used < DRAW_LIMITS.points;
  const at = (e: PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [round3((e.clientX - r.left) / r.width), round3((e.clientY - r.top) / r.height)];
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!can) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    liveRef.current = [at(e)]; setLive(liveRef.current);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const cur = liveRef.current; if (!cur) return;
    if (cur.length >= Math.min(DRAW_LIMITS.perStroke, DRAW_LIMITS.points - used)) return;
    const p = at(e), l = cur[cur.length - 1]!;
    if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 0.006) return;
    liveRef.current = [...cur, p]; setLive(liveRef.current);
  };
  const up = () => { const cur = liveRef.current; liveRef.current = null; setLive(null); if (cur) setDraft([...draft, cur]); };
  return (
    <div>
      <svg ref={ref} viewBox="0 0 1000 1000" className="w-full aspect-square rounded-2xl select-none" data-testid="canvas-draw"
        style={{ background: '#F4EFE3', touchAction: 'none', cursor: can ? 'crosshair' : 'not-allowed', opacity: disabled ? .6 : 1 }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => liveRef.current && up()}>
        {base.map((s, i) => <path key={`b${i}`} d={strokePath(s, 1000, 1000)} fill="none" stroke="#14121F" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />)}
        {draft.map((s, i) => <path key={`d${i}`} d={strokePath(s, 1000, 1000)} fill="none" stroke="#8B5CF6" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />)}
        {live && <path d={strokePath(live, 1000, 1000)} fill="none" stroke="#8B5CF6" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <div className="flex items-center gap-2 mt-2">
        <span className="faint text-[12px] flex-1 tabular-nums" data-testid="text-ink">{labels.strokesLeft(max - draft.length)} · {labels.pointsLeft(DRAW_LIMITS.points - used)}</span>
        <button className="btn btn-ghost btn-sm" disabled={!draft.length || disabled} onClick={() => setDraft(draft.slice(0, -1))} data-testid="button-undo-stroke"><Undo2 size={14} /> {labels.undo}</button>
        {max > 1 && <button className="btn btn-ghost btn-sm" disabled={!draft.length || disabled} onClick={() => setDraft([])} data-testid="button-clear-draw"><Eraser size={14} /> {labels.clear}</button>}
      </div>
    </div>
  );
}
