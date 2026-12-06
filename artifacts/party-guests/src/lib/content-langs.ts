import { useEffect, useState } from 'react';
import { UI_LANGS, type UiLang } from './i18n';

/** Card languages available per game, from the server content manifest (cached per page load). */
let cache: Promise<Record<string, UiLang[]>> | null = null;
function load(): Promise<Record<string, UiLang[]>> {
  cache ??= fetch('/api/rooms-api/content/manifest', { credentials: 'include' })
    .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then((m: { packs?: { gameId: string; lang: string }[] }) => {
      const out: Record<string, UiLang[]> = {};
      for (const p of m.packs ?? []) if ((UI_LANGS as string[]).includes(p.lang)) (out[p.gameId] ??= []).includes(p.lang as UiLang) || out[p.gameId].push(p.lang as UiLang);
      return out;
    })
    .catch(e => { cache = null; throw e; });
  return cache;
}
/** null while loading or if the manifest failed (then every language is offered and the server validates). */
export function useContentLangs(gameId: string): UiLang[] | null {
  const [map, setMap] = useState<Record<string, UiLang[]> | null>(null);
  useEffect(() => { let live = true; load().then(m => { if (live) setMap(m); }, () => undefined); return () => { live = false; }; }, []);
  if (!map) return null;
  const langs = map[gameId];
  return langs?.length ? UI_LANGS.filter(l => langs.includes(l)) : null;
}
