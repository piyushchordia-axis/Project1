import { useSyncExternalStore } from 'react';

type Toast = { id: number; text: string; tone: 'err' | 'ok' };
let items: Toast[] = [];
let n = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());

export function toast(text: string, tone: Toast['tone'] = 'err') {
  const id = ++n; items = [...items.slice(-2), { id, text, tone }]; emit();
  setTimeout(() => { items = items.filter(t => t.id !== id); emit(); }, 3800);
}

export function Toasts() {
  const list = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => items);
  return (
    <div className="fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
      {list.map(t => (
        <div key={t.id} data-testid="toast" className="pop raised px-4 py-3 text-[15px] font-semibold max-w-md w-full"
          style={{ borderColor: t.tone === 'err' ? 'rgba(248,113,113,.5)' : 'rgba(52,211,153,.5)', color: t.tone === 'err' ? 'var(--red)' : 'var(--green)' }}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
