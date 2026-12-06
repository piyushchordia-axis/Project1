import { UserPlus } from 'lucide-react';
import type { RoomPlayer } from '@workspace/api-client-react';
import { Avatar } from '@/components/bits';
import { useTr } from '@/lib/i18n';

/** Choose your own seat from the party roster, or add yourself as a new person. */
export function SeatPicker({ players, occupied = [], selected, onPick, onAddSelf, addSelf }: {
  players: RoomPlayer[]; occupied?: string[]; selected: string | null; addSelf: boolean;
  onPick: (p: RoomPlayer) => void; onAddSelf: () => void;
}) {
  const tr = useTr();
  return (
    <div className="mt-5" data-testid="section-seat-picker">
      <span className="eyebrow">{tr('Which one is you?', 'आप कौन हैं?', 'Aap kaun ho?')}</span>
      <div className="grid grid-cols-2 gap-2 mt-2">
        {players.map(p => {
          const taken = occupied.includes(p.id);
          const on = selected === p.id;
          return (
            <button type="button" key={p.id} disabled={taken} aria-pressed={on} onClick={() => onPick(p)} data-testid={`button-seat-${p.id}`}
              className="raised flex items-center gap-2 p-2 text-left transition-colors"
              style={{ borderColor: on ? 'var(--violet)' : undefined, background: on ? 'rgba(139,92,246,.22)' : undefined, opacity: taken ? 0.45 : 1 }}>
              <Avatar p={p} size={34} />
              <span className="flex-1 min-w-0">
                <span className="block font-semibold truncate">{p.name}</span>
                {taken && <span className="block faint text-[12px]">{tr('Already joined', 'पहले से जुड़े', 'Already jud gaye')}</span>}
              </span>
            </button>
          );
        })}
        <button type="button" aria-pressed={addSelf} onClick={onAddSelf} data-testid="button-seat-add-self"
          className="raised flex items-center gap-2 p-2 text-left"
          style={{ borderColor: addSelf ? 'var(--pink)' : undefined, background: addSelf ? 'rgba(236,72,153,.18)' : undefined }}>
          <span className="avatar" style={{ width: 34, height: 34, background: 'var(--glass)' }}><UserPlus size={16} /></span>
          <span className="font-semibold">{tr('Add myself', 'मुझे जोड़ें', 'Mujhe add karo')}</span>
        </button>
      </div>
      <p className="faint text-[12px] mt-2">{tr('Your seat stays private on this phone. Nobody can take it by typing your name.', 'आपकी सीट इसी फ़ोन पर निजी रहती है। कोई नाम लिखकर इसे नहीं ले सकता।', 'Aapki seat isi phone pe private hai. Koi naam likh ke nahi le sakta.')}</p>
    </div>
  );
}
