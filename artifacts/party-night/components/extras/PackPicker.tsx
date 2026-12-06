import React from 'react';
import { View } from 'react-native';
import { C } from '@/constants/theme';
import { useLibrary } from '@/lib/library';
import { familyOnly } from '@/lib/occasionApply';
import { GlassCard, Segment, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

/** Choose built-in content or one of my custom packs for this game. Returns '' for built-in. */
export function PackPicker({ gameId, value, onChange }: { gameId: string; value: string; onChange: (id: string) => void }) {
  const x = useX(); const lib = useLibrary();
  const lock = familyOnly(lib.occasion);
  const mine = lib.packs.filter(p => p.gameId === gameId && p.items.length && (!lock || p.level === 'family'));
  if (!mine.length) return lock ? <Txt v="small" color={C.green}>{x('familyLocked')}</Txt> : null;
  const sel = mine.find(p => p.id === value);
  return <GlassCard style={{ gap: 10 }} testID="pack-picker">
    <Txt v="label" color={C.muted}>{x('usePack')}</Txt>
    <Segment options={[{ value: '', label: x('builtIn') }, ...mine.map(p => ({ value: p.id, label: p.name }))]} value={sel ? value : ''} onChange={onChange} accent={C.amber} />
    {sel ? <View><Txt v="small" color={C.amber}>{sel.items.length} {x('items')} · {sel.lang} · {sel.level === 'family' ? x('family') : x('friends')}</Txt></View> : null}
  </GlassCard>;
}
/** Items of a saved, validated pack (re-validated at load) for this game; null when built-in is selected. */
export function usePackItems(packId: string, gameId?: string) {
  const lib = useLibrary();
  const p = lib.packs.find(q => q.id === packId && (!gameId || q.gameId === gameId));
  if (!p || (familyOnly(lib.occasion) && p.level !== 'family')) return null;
  return p.items;
}
