import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { getSharedPartyPack, reportSharedPartyPack, runPartyFeature } from '@workspace/api-client-react';
import { CUSTOM_GAMES, validateCustomPack, type CustomPack } from '@party-night/engine';
import { C } from '@/constants/theme';
import { makeId } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { useLibrary } from '@/lib/library';
import { gameLabel, packDraft } from '@/lib/extras';
import { apiError, tokenFrom, useFeatureAuth } from '@/lib/partyApi';
import { fx } from '@/lib/feedback';
import { analytics } from '@/lib/analytics';
import { Button, EmptyState, GlassCard, Header, Input, Screen, SectionTitle, Segment, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';
import { SyncBadge } from '@/components/extras/SyncBadge';

export default function Packs() {
  const x = useX(); const lib = useLibrary(); const auth = useAuth(); const options = useFeatureAuth();
  const [link, setLink] = useState(''); const [preview, setPreview] = useState<{ token: string; pack: CustomPack } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const [desc, setDesc] = useState(''); const [gGame, setGGame] = useState('charades'); const [gLevel, setGLevel] = useState<'family' | 'friends'>('family');
  const requestId = useRef<string | null>(null);
  const atLimit = !lib.premium && lib.packs.length >= lib.limits.customPackFreeLimit;
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(null); try { await fn(); } catch (e) { fx.warn(); setMsg({ ok: false, text: apiError(e, x('saveFail')) }); } finally { setBusy(false); } };

  const loadPreview = () => run(async () => {
    const token = tokenFrom(link); if (!token) throw new Error(x('linkPh'));
    const res = await getSharedPartyPack(token, await options());
    const pack = validateCustomPack((res.data as { pack?: unknown }).pack, lib.limits.customPackMaxItems, lib.limits.customPackMaxBytes);
    setPreview({ token, pack });
  });
  const generate = () => run(async () => {
    requestId.current ??= makeId('gen');
    const res = await runPartyFeature('generatePack', { payload: { description: desc.trim().slice(0, 300), gameId: gGame, lang: x.lang, level: gLevel, requestId: requestId.current } }, await options());
    const d = res.data as { pack?: unknown; mock?: boolean; remaining?: number; message?: string };
    const pack = validateCustomPack({ ...(d.pack as object), id: makeId('pack') }, lib.limits.customPackMaxItems, lib.limits.customPackMaxBytes);
    requestId.current = null;
    analytics.track('ai_pack_generated', { gameId: pack.gameId, count: pack.items.length, mock: d.mock !== false });
    packDraft.current = pack; packDraft.mock = d.mock !== false; packDraft.message = typeof d.remaining === 'number' ? x('remaining', { n: d.remaining }) : String(d.message ?? '');
    router.push('/party/pack/draft' as Href);
  });

  return <Screen>
    <Header kicker={x('keep')} title={x('packs')} right={<SyncBadge />} />
    <Txt v="small" color={lib.premium ? C.green : C.muted}>{lib.premium ? x('unlimited') : x('limit', { a: lib.packs.length, b: lib.limits.customPackFreeLimit })}</Txt>
    {!lib.loaded ? <View style={{ height: 90, borderRadius: 24, backgroundColor: C.glass }} /> : null}
    {lib.loaded && !lib.packs.length ? <EmptyState icon="book-open" title={x('noPacks')} body={x('noPacksBody')} /> : null}
    {lib.packs.map((p, i) => <GlassCard key={p.id} delay={i * 40} testID={`pack-${p.id}`} onPress={() => router.push(`/party/pack/${p.id}` as Href)} style={{ gap: 4 }}>
      <Txt v="h3">{p.name}</Txt>
      <Txt v="small" color={C.muted}>{gameLabel(p.gameId)} · {p.lang} · {p.level === 'family' ? x('family') : x('friends')} · {p.items.length} {x('items')}</Txt>
    </GlassCard>)}
    {atLimit ? <Txt color={C.amber}>{x('limitHit')}</Txt> : null}
    <Button testID="pack-new" icon="plus" label={x('newPack')} disabled={atLimit} onPress={() => router.push('/party/pack/new' as Href)} />

    <SectionTitle>{x('importPack')}</SectionTitle>
    <GlassCard style={{ gap: 10 }}>
      <Input testID="pack-link" value={link} onChangeText={t => { setLink(t); setPreview(null); }} placeholder={x('linkPh')} autoCapitalize="none" autoCorrect={false} />
      <Button size="md" variant="soft" icon="eye" label={x('preview')} disabled={busy || !link.trim()} onPress={loadPreview} />
      {preview ? <View style={{ gap: 8 }}>
        <Txt v="h3">{preview.pack.name}</Txt>
        <Txt v="small" color={C.muted}>{gameLabel(preview.pack.gameId)} · {preview.pack.lang} · {preview.pack.items.length} {x('items')}</Txt>
        {preview.pack.items.slice(0, 8).map(it => <Txt key={it.id} v="small">• {it.text}</Txt>)}
        <Button size="md" icon="download" label={x('addMine')} disabled={busy || atLimit} onPress={() => run(async () => {
          try { await lib.savePack({ ...preview.pack, id: makeId('pack'), version: 1 }); } catch (e) { if (e instanceof Error && e.message === 'LIMIT') throw new Error(x('limitHit')); throw e; }
          analytics.track('pack_imported', { gameId: preview.pack.gameId, count: preview.pack.items.length, updated: false });
          fx.success(); setMsg({ ok: true, text: x('done') }); setPreview(null); setLink('');
        })} />
        <Button size="sm" variant="danger" icon="flag" label={x('report')} disabled={busy} onPress={() => run(async () => {
          await reportSharedPartyPack(preview.token, await options()); setPreview(null); setMsg({ ok: true, text: x('reported') });
        })} />
      </View> : null}
    </GlassCard>

    <SectionTitle>{x('generate')}</SectionTitle>
    <GlassCard style={{ gap: 10 }}>
      {!auth.user || !lib.premium ? <Txt color={C.muted}>{x('genPremium')}</Txt> : <>
        <Input value={desc} maxLength={300} onChangeText={setDesc} placeholder={x('genDesc')} multiline />
        <Segment options={CUSTOM_GAMES.filter(g => ['charades', 'tod', 'nhie', 'imposter', 'hotseat', 'matbolna'].includes(g)).map(g => ({ value: g, label: gameLabel(g) }))} value={gGame} onChange={setGGame} />
        <Segment options={[{ value: 'family', label: x('family') }, { value: 'friends', label: x('friends') }]} value={gLevel} onChange={setGLevel} />
        <Txt v="small" color={C.amber}>{x('mock')}</Txt>
        <Button testID="pack-generate" size="md" icon="feather" label={x('generate')} disabled={busy || desc.trim().length < 3} onPress={generate} />
      </>}
    </GlassCard>
    {msg ? <Txt color={msg.ok ? C.green : C.red}>{msg.text}</Txt> : null}
    {lib.limits.reviewAllowed || (__DEV__ && auth.user) ? <Button variant="ghost" size="sm" icon="shield" label={x('review')} onPress={() => router.push('/party/review' as Href)} /> : null}
  </Screen>;
}
