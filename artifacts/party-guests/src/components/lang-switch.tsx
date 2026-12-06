import { Languages } from 'lucide-react';
import { UI_LANGS, UI_LANG_LABEL, setUiLang, useT } from '@/lib/i18n';

export function LangSwitch() {
  const { t, lang } = useT();
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-full p-1" style={{ background: 'var(--glass)', border: '1px solid var(--line)' }} role="group" aria-label={t('uiLang')}>
      <Languages size={14} className="faint ml-1.5" />
      {UI_LANGS.map(l => (
        <button key={l} lang={l} aria-label={UI_LANG_LABEL[l]} onClick={() => setUiLang(l)} data-testid={`button-ui-lang-${l}`} aria-pressed={lang === l}
          className="px-2.5 h-7 rounded-full text-[13px] font-bold transition-colors"
          style={{ background: lang === l ? 'var(--violet)' : 'transparent', color: lang === l ? '#fff' : 'var(--muted)' }}>
          {UI_LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}
