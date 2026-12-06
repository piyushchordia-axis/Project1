import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import type { Lang } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { LANGS } from '@/lib/i18n';
import { LEVELS, useParty, type Level } from '@/lib/store';
import { PackPicker, usePackItems } from '@/components/extras/PackPicker';
import { xc } from '@/lib/extrasCopy';
import { buildRound, categoriesFor, maxImposters, packSize } from '@/lib/imposterRound';
import { fx } from '@/lib/feedback';
import {useRemoteContent} from '@/lib/remote';
import { Button, EmptyState, GlassCard, Header, PlayerChip, Screen, SectionTitle, Segment, Stepper, ToggleRow, Txt } from '@/components/ui';
import { ContentLangPicker } from '@/components/ContentLangPicker';

const DISC = [0, 60, 120, 180, 300];

export default function Setup() {
  const { t, players, settings, updateImposterSetup, setImposterRound, imposterRound, reportError } = useParty();
  const s = settings.imposter;
  const remote=useRemoteContent();
  const [busy, setBusy] = useState(false);
  const [customPack, setCustomPack] = useState('');
  const customItems = usePackItems(customPack, 'imposter');
  const customWords = useMemo(() => (customItems ?? []).filter(i => i.text.trim()).map(i => ({ id: i.id, word: i.text.trim(), hint: (i.answer ?? '').trim(), category: (i.category ?? '').trim() || 'custom' })), [customItems]);
  const selectedIds = useMemo(() => {
    const ids = s.playerIds ?? players.map(p => p.id);
    return ids.filter(id => players.some(p => p.id === id));
  }, [s.playerIds, players]);
  const selected = players.filter(p => selectedIds.includes(p.id));
  const n = selected.length;
  const maxImp = maxImposters(n);
  const cats = categoriesFor(s.contentLang, s.level);
  const size = packSize(s.contentLang, s.level, s.category);
  const levelAllowed = (l: Level) => LEVELS.indexOf(l) <= LEVELS.indexOf(settings.ageGate);
  const ok = n >= 3 && n <= 15 && (customPack ? customWords.length > 0 : size > 0) && levelAllowed(s.level) && remote.enabled('imposter');
  const inProgress = imposterRound && imposterRound.phase !== 'results';

  const toggle = (id: string) => {
    const next = selectedIds.includes(id) ? selectedIds.filter(x => x !== id) : [...selectedIds, id];
    updateImposterSetup({ playerIds: next.length === players.length ? null : next });
  };

  const start = async () => {
    if (!ok) return;
    setBusy(true);
    try {
      // A chosen custom pack is used as-is (text→word, answer→hint); never silently fall back to the built-in pack.
      const pack = customPack
        ? { id: `custom-${customPack}`, gameId: 'imposter' as const, lang: s.contentLang, tier: 'free' as const, level: s.level, version: 1, items: customWords }
        : await remote.loadImposterPack(s.contentLang, s.level);
      if (customPack && !customWords.length) throw new Error('EMPTY_PACK');
      const state = buildRound({ ...s, ...(customPack ? { category: 'all' } : {}), imposters: Math.min(s.imposters, maxImp) }, selected, pack);
      if (await setImposterRound(state)) { fx.success(); router.replace('/imposter/play'); }
    } catch (e) {
      reportError(e instanceof Error && e.message === 'EMPTY_PACK' ? t.imposter.emptyPack : t.errors.actionFailed);
    } finally { setBusy(false); }
  };

  return (
    <Screen world="imposter">
      <Header kicker={t.imposter.name} title={t.imposter.setup} right={
        <Pressable onPress={() => router.push('/imposter/howto')} hitSlop={8} accessibilityLabel={t.hub.howTo}><Feather name="help-circle" size={24} color={C.neonCyan} /></Pressable>} />

      {inProgress && (
        <GlassCard accent={C.neonMagenta} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 22 }}>
          <Txt style={{ flex: 1, fontFamily: F.display }}>{t.imposter.resumeBanner}</Txt>
          <Button size="sm" variant="neon" label={t.imposter.resumeBtn} onPress={() => router.replace('/imposter/play')} />
        </GlassCard>
      )}

      <SectionTitle right={<Pressable onPress={() => updateImposterSetup({ playerIds: null })} hitSlop={8}><Txt v="small" color={C.neonCyan} style={{ fontFamily: F.display }}>{t.imposter.allOn}</Txt></Pressable>}>
        {t.imposter.who} · {t.imposter.countSel(n)}
      </SectionTitle>
      {players.length < 3 ? (
        <EmptyState icon="user-plus" title={t.hub.needMore(3 - players.length)} body={t.hub.emptyCrewBody}
          action={<Button size="md" label={t.common.back} onPress={() => router.replace('/')} />} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {players.map(p => <PlayerChip key={p.id} player={p} selected={selectedIds.includes(p.id)} dim={!selectedIds.includes(p.id)} onPress={() => toggle(p.id)} />)}
        </View>
      )}
      {players.length >= 3 && (n < 3 || n > 15) ? <Txt v="small" color={C.red}>{t.imposter.needPlayers}</Txt> : null}

      <GlassCard style={{ gap: 14 }}>
        <Txt v="label" color={C.muted}>{t.imposter.contentLang}</Txt>
        <ContentLangPicker gameId="imposter" value={s.contentLang} onChange={v => updateImposterSetup({ contentLang: v, category: 'all' })} uiLang={settings.appLang} />
        <Txt v="label" color={C.muted}>{t.imposter.level}</Txt>
        <Segment<Level> accent={C.neonCyan}
          options={LEVELS.map(l => ({ value: l, label: t.settings.levels[l], disabled: !levelAllowed(l), icon: levelAllowed(l) ? undefined : 'lock' }))}
          value={s.level} onChange={v => updateImposterSetup({ level: v, category: 'all' })} />
        {!levelAllowed('spicy') && <Txt v="small" color={C.faint}>{t.imposter.lockedLevel}</Txt>}
      </GlassCard>

      {size === 0 && cats.length === 0 ? (
        <EmptyState icon="slash" title={t.imposter.emptyPack} body={s.level === 'spicy' ? t.imposter.emptySpicy : t.imposter.emptyPack} />
      ) : (
        <>
          <SectionTitle>{t.imposter.category}</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
            {['all', ...cats].map(c => {
              const on = s.category === c;
              return (
                <Pressable key={c} onPress={() => { fx.select(); updateImposterSetup({ category: c }); }} style={[styles.cat, on && { backgroundColor: C.neonMagenta, borderColor: C.neonMagenta }]}>
                  {c === 'all' && <Feather name="shuffle" size={14} color={on ? C.imposterInk : C.muted} />}
                  <Txt v="small" color={on ? C.imposterInk : C.muted} style={{ fontFamily: F.display }}>{c === 'all' ? t.imposter.anyCat : c}</Txt>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}

      <GlassCard style={{ gap: 16 }}>
        <Stepper label={t.imposter.imposters} value={Math.min(s.imposters, maxImp)} min={1} max={maxImp} onChange={v => updateImposterSetup({ imposters: v })} />
        <ToggleRow icon="key" label={t.imposter.hint} sub={t.imposter.hintSub} value={s.showHint} onChange={v => updateImposterSetup({ showHint: v })} />
        <Txt v="label" color={C.muted}>{t.imposter.discussion}</Txt>
        <Segment<number> accent={C.neonCyan} options={DISC.map(d => ({ value: d, label: d === 0 ? t.imposter.noTimer : `${d / 60}m` }))} value={s.discussionSeconds} onChange={v => updateImposterSetup({ discussionSeconds: v })} />
      </GlassCard>

      <PackPicker gameId="imposter" value={customPack} onChange={setCustomPack} />
      {customPack && !customWords.length ? <Txt v="small" color={C.amber}>{xc(settings.appLang)('noBuiltIn')}</Txt> : null}
      <Button variant="neon" icon="layers" label={t.imposter.start} onPress={start} disabled={!ok || busy} testID="imposter-start" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cat: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.glass },
});
