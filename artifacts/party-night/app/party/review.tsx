import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { runPartyFeature } from '@workspace/api-client-react';
import { C } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { apiError, useFeatureAuth } from '@/lib/partyApi';
import { Button, EmptyState, GlassCard, Header, Screen, Txt } from '@/components/ui';
import { useX } from '@/components/extras/Scorers';

type Report = { token: string; status: string; at: number | string };
export default function Review() {
  const x = useX(); const auth = useAuth(); const options = useFeatureAuth();
  const [reports, setReports] = useState<Report[] | null>(null); const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [previews, setPreviews] = useState<Record<string, string[]>>({});
  const load = useCallback(async () => {
    setErr(null);
    try { const res = await runPartyFeature('listReports', { payload: {} }, await options()); const r = (res.data as { reports?: Report[] }).reports; setReports(Array.isArray(r) ? r : []); }
    catch (e) { setReports([]); setErr(apiError(e, x('saveFail'))); }
  }, [options]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const act = async (token: string, decision: 'preview' | 'approve' | 'remove') => {
    setBusy(true); setErr(null);
    try {
      const res = await runPartyFeature('reviewPack', { payload: { token, decision } }, await options());
      if (decision === 'preview') { const pack = (res.data as { pack?: { name?: unknown; items?: { text?: unknown }[] } }).pack; setPreviews(p => ({ ...p, [token]: [String(pack?.name ?? ''), ...(pack?.items ?? []).slice(0, 20).map(i => String(i.text ?? ''))] })); }
      else await load();
    } catch (e) { setErr(apiError(e, x('saveFail'))); } finally { setBusy(false); }
  };
  return <Screen>
    <Header kicker={x('packs')} title={x('review')} />
    {__DEV__ && auth.user ? <Button size="sm" variant="ghost" icon="key" label={x('claimOwner')} disabled={busy} onPress={async () => { setBusy(true); try { await runPartyFeature('claimReviewOwner', { payload: {} }, await options()); await load(); } catch (e) { setErr(apiError(e, x('saveFail'))); } finally { setBusy(false); } }} /> : null}
    {err ? <GlassCard accent={C.red} style={{ gap: 8 }}><Txt>{err}</Txt><Button size="sm" variant="ghost" label={x('retry')} onPress={load} /></GlassCard> : null}
    {reports === null ? <ActivityIndicator color={C.pink} /> : !reports.length ? <EmptyState icon="shield" title={x('review')} body={x('noReports')} /> : reports.map(r => <GlassCard key={r.token} style={{ gap: 8 }}>
      <Txt v="small" color={C.muted}>{r.status} · {new Date(typeof r.at === 'number' ? r.at : Date.parse(String(r.at))).toLocaleString()}</Txt>
      <Txt v="small" color={C.faint}>…{r.token.slice(-6)}</Txt>
      {previews[r.token]?.map((t, i) => <Txt key={i} v={i ? 'small' : 'h3'}>{t}</Txt>)}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button size="sm" variant="ghost" label={x('preview')} disabled={busy} onPress={() => act(r.token, 'preview')} />
        <Button size="sm" variant="soft" label={x('approve')} disabled={busy} onPress={() => act(r.token, 'approve')} />
        <Button size="sm" variant="danger" label={x('remove')} disabled={busy} onPress={() => act(r.token, 'remove')} />
      </View>
    </GlassCard>)}
  </Screen>;
}
