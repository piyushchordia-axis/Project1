import React, { useMemo, useState } from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { runPartyFeature } from '@workspace/api-client-react';
import { analytics } from '@/lib/analytics';
import { CUSTOM_GAMES, validateCustomPack, type CustomPack } from '@party-night/engine';
import { C } from '@/constants/theme';
import { makeId } from '@/lib/store';
import { useLibrary } from '@/lib/library';
import { gameLabel, packDraft } from '@/lib/extras';
import { apiError, guestUrl, useFeatureAuth } from '@/lib/partyApi';
import { fx } from '@/lib/feedback';
import { Button, ConfirmDialog, GlassCard, Header, IconButton, Input, Screen, SectionTitle, Segment, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

type Row = { id: string; text: string; answer: string; category: string; banned: string };
const LANGS = ['en', 'hi', 'hinglish', 'mr', 'gu', 'ta', 'te', 'bn'];
const toRows = (p: CustomPack): Row[] => p.items.map(i => ({ id: i.id, text: i.text, answer: i.answer ?? '', category: i.category ?? '', banned: (i.banned ?? []).join(', ') }));

export default function PackEditor() {
  const { id = 'new' } = useLocalSearchParams<{ id: string }>();
  const x = useX(); const lib = useLibrary(); const options = useFeatureAuth();
  const existing = lib.packs.find(p => p.id === id);
  const initial = useMemo<CustomPack | null>(() => (id === 'draft' ? packDraft.current : existing ?? null), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [packId] = useState(() => initial?.id ?? makeId('pack'));
  const [name, setName] = useState(initial?.name ?? '');
  const [gameId, setGameId] = useState(initial?.gameId ?? 'charades');
  const [lang, setLang] = useState(initial?.lang ?? x.lang);
  const [level, setLevel] = useState<'family' | 'friends'>(initial?.level ?? 'family');
  const [rows, setRows] = useState<Row[]>(() => (initial ? toRows(initial) : [{ id: 'item-1', text: '', answer: '', category: '', banned: '' }]));
  const [bulk, setBulk] = useState('');
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [ask, setAsk] = useState(false);
  const [share, setShare] = useState<string | null>(null);
  const isSaved = !!lib.packs.find(p => p.id === packId);

  const build = (): CustomPack => ({
    id: packId, name, gameId, lang, level, version: existing?.version ?? 1, tier: 'free',
    items: rows.filter(r => r.text.trim()).map(r => ({
      id: r.id, text: r.text,
      ...(gameId === 'gunguna' ? { answer: r.answer } : {}),
      ...(gameId === 'nakli' ? { category: r.category } : {}),
      ...(gameId === 'matbolna' ? { banned: r.banned.split(',').map(s => s.trim()).filter(Boolean) } : {}),
    })),
  });
  const check = useMemo(() => { try { validateCustomPack(build(), lib.limits.customPackMaxItems, lib.limits.customPackMaxBytes); return null; } catch (e) { return e instanceof Error ? e.message : String(e); } }, [name, gameId, lang, level, rows, lib.limits]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextId = () => `item-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  const save = async () => {
    setBusy(true); setErr(null);
    try { const p = build(); const isNew = !lib.packs.some(q => q.id === p.id); await lib.savePack(p); if (isNew) analytics.track('pack_created', { gameId: p.gameId, count: p.items.length, mock: id === 'draft' && packDraft.mock }); fx.success(); if (id === 'draft') packDraft.current = null; router.back(); }
    catch (e) { fx.warn(); setErr(e instanceof Error && e.message === 'LIMIT' ? x('limitHit') : e instanceof Error ? e.message : x('saveFail')); }
    finally { setBusy(false); }
  };
  const doShare = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await runPartyFeature('sharePack', { payload: { id: packId } }, await options());
      const token = (res.data as { token?: string }).token; if (typeof token !== 'string') throw new Error(x('saveFail'));
      analytics.track('pack_shared', { gameId: lib.packs.find(p => p.id === packId)?.gameId ?? 'unknown' });
      const url = guestUrl(`/pack/${token}`); setShare(url); await Share.share({ message: url });
    } catch (e) { setErr(apiError(e, x('saveFail'))); } finally { setBusy(false); }
  };
  return <Screen>
    <Header kicker={x('packs')} title={name.trim() || x('newPack')} />
    {id === 'draft' ? <GlassCard accent={C.amber} style={{ gap: 4 }}><Txt v="small" color={C.amber}>{packDraft.mock ? x('mock') : x('unsaved')}</Txt>{packDraft.message ? <Txt v="small" color={C.muted}>{packDraft.message}</Txt> : null}</GlassCard> : null}
    <GlassCard style={{ gap: 12 }}>
      <Input testID="pack-name" value={name} maxLength={80} onChangeText={setName} placeholder={x('packName')} />
      <Txt v="label" color={C.muted}>{x('game')}</Txt>
      <View style={styles.wrap}>{CUSTOM_GAMES.map(g => <Button key={g} size="sm" variant={g === gameId ? 'primary' : 'ghost'} label={gameLabel(g)} onPress={() => setGameId(g)} />)}</View>
      <Txt v="label" color={C.muted}>{x('lang')}</Txt>
      <View style={styles.wrap}>{LANGS.map(l => <Button key={l} size="sm" variant={l === lang ? 'primary' : 'ghost'} label={l} onPress={() => setLang(l)} />)}</View>
      <Segment options={[{ value: 'family', label: x('family') }, { value: 'friends', label: x('friends') }]} value={level} onChange={setLevel} />
    </GlassCard>
    <SectionTitle right={<Txt v="small" color={C.muted}>{rows.filter(r => r.text.trim()).length}/{lib.limits.customPackMaxItems}</Txt>}>{x('items')}</SectionTitle>
    {rows.map((r, i) => <GlassCard key={r.id} style={{ gap: 8 }}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}><Input testID={`pack-item-${i}`} value={r.text} maxLength={500} placeholder={x('text')} onChangeText={t => setRows(rows.map(q => (q.id === r.id ? { ...q, text: t } : q)))} /></View>
        <IconButton icon="x" label={x('del')} onPress={() => setRows(rows.filter(q => q.id !== r.id))} />
      </View>
      {gameId === 'gunguna' ? <Input value={r.answer} maxLength={200} placeholder={x('film')} onChangeText={t => setRows(rows.map(q => (q.id === r.id ? { ...q, answer: t } : q)))} /> : null}
      {gameId === 'nakli' ? <Input value={r.category} maxLength={80} placeholder={x('category')} onChangeText={t => setRows(rows.map(q => (q.id === r.id ? { ...q, category: t } : q)))} /> : null}
      {gameId === 'matbolna' ? <Input value={r.banned} maxLength={420} placeholder={x('banned')} onChangeText={t => setRows(rows.map(q => (q.id === r.id ? { ...q, banned: t } : q)))} /> : null}
    </GlassCard>)}
    <Button size="md" variant="soft" icon="plus" label={x('addItem')} disabled={rows.length >= lib.limits.customPackMaxItems} onPress={() => setRows([...rows, { id: nextId(), text: '', answer: '', category: '', banned: '' }])} />
    <GlassCard style={{ gap: 8 }}>
      <Input value={bulk} multiline onChangeText={setBulk} placeholder={x('bulk')} style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <Button size="sm" variant="ghost" label={x('addLines')} disabled={!bulk.trim()} onPress={() => {
        const lines = bulk.split('\n').map(s => s.trim()).filter(Boolean).slice(0, Math.max(0, lib.limits.customPackMaxItems - rows.length));
        setRows([...rows.filter(r => r.text.trim()), ...lines.map(t => ({ id: nextId() + Math.random().toString(36).slice(2, 5), text: t.slice(0, 500), answer: '', category: '', banned: '' }))]); setBulk('');
      }} />
    </GlassCard>
    {check ? <Txt v="small" color={C.amber}>{check}</Txt> : null}
    {err ? <GlassCard accent={C.red}><Txt>{err}</Txt></GlassCard> : null}
    <Button testID="pack-save" label={x('save')} icon="check" disabled={!!check || busy} onPress={save} />
    {isSaved ? <>
      <SectionTitle>{x('share')}</SectionTitle>
      <Txt v="small" color={C.faint}>{x('shareNote')}</Txt>
      <Button size="md" variant="soft" icon="share-2" label={x('share')} disabled={busy} onPress={doShare} />
      {share ? <View style={{ gap: 8 }}><Txt v="small" selectable color={C.cyan}>{share}</Txt><Button size="sm" variant="ghost" icon="maximize" label={x('openQr')} onPress={() => Linking.openURL(share).catch(() => undefined)} /></View> : null}
      <Button size="md" variant="ghost" icon="users" label={x('roomPack')} disabled={busy} onPress={async () => {
        setBusy(true); setErr(null);
        try {
          const res = await runPartyFeature('sharePack', { payload: { id: packId } }, await options());
          const token = (res.data as { token?: string }).token; if (typeof token !== 'string') throw new Error(x('saveFail'));
          const saved = lib.packs.find(p => p.id === packId)!;
          analytics.track('pack_shared', { gameId: saved.gameId, mode: 'room' });
          await lib.setExtras({ roomPack: { gameId: saved.gameId, token, name: saved.name, lang: saved.lang, level: saved.level } }); fx.success();
        } catch (e) { setErr(apiError(e, x('saveFail'))); } finally { setBusy(false); }
      }} />
      {lib.roomPack?.name === name ? <Txt v="small" color={C.green}>{x('roomPackNote')}</Txt> : null}
      <Button size="sm" variant="danger" icon="trash-2" label={x('del')} onPress={() => setAsk(true)} />
    </> : null}
    <ConfirmDialog visible={ask} danger title={x('del')} body={name} confirmLabel={x('del')} onCancel={() => setAsk(false)} onConfirm={async () => { setAsk(false); try { await lib.deletePack(packId); router.back(); } catch { setErr(x('saveFail')); } }} />
  </Screen>;
}
const styles = StyleSheet.create({ wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 } });
