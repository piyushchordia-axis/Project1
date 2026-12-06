import React, {useState} from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import {router} from 'expo-router';
import type { Lang } from '@party-night/engine';
import { C, F } from '@/constants/theme';
import { LANGS, UI_LANGS, langLabel } from '@/lib/i18n';
import type { AppLang } from '@party-night/content';
import { useScriptFontState } from '@/lib/fonts';
import { txFor } from '@/lib/tx';
import { LEVELS, useParty, type Level } from '@/lib/store';
import { fx } from '@/lib/feedback';
import { ConfirmDialog, GlassCard, Screen, SectionTitle, Segment, ToggleRow, Txt } from '@/components/ui';
import {accountCopy} from '@/lib/accountCopy';
import {premiumCopy} from '@/lib/premiumCopy';
import { ContentLangPicker } from '@/components/ContentLangPicker';
import { nightCopy } from '@/lib/nightCopy';

export default function Settings() {
  const { t, settings, updateSettings, updateImposterSetup } = useParty();
  const [confirmAge,setConfirmAge]=useState(false);
  const fontState = useScriptFontState();
  const tx=txFor(settings.appLang);
  const nc=nightCopy(settings.appLang);
  const ageCopy=[tx('Are you 18 or older?','क्या आपकी उम्र 18 वर्ष या अधिक है?','Kya aap 18 saal ya usse zyaada hain?'),tx('This level has no content yet. Any adult content added later will be for ages 18+ only.','इस स्तर में अभी कोई सामग्री नहीं है। बाद में जोड़ी गई वयस्क सामग्री केवल 18+ लोगों के लिए होगी।','Is level mein abhi content nahi hai. Baad mein aane waala adult content sirf 18+ ke liye hoga.'),tx('I am 18+','मैं 18+ हूँ','Main 18+ hoon')];
  const langOpts = LANGS.map(l => ({ value: l, label: t.langs[l] }));
  const levelColor: Record<Level, string> = { family: C.green, friends: C.amber, spicy: C.red };
  return (
    <Screen tabbed>
      <Txt v="title">{t.settings.title}</Txt>
      <GlassCard onPress={()=>router.push('/account')} style={{gap:8}}>
        <Txt v="h2">{accountCopy(settings.appLang).title}</Txt>
        <Txt color={C.muted}>{accountCopy(settings.appLang).optional}</Txt>
      </GlassCard>
      <GlassCard onPress={()=>router.push('/premium')} accent={C.amber} style={{gap:8}}>
        <Txt v="h2" color={C.amber}>{premiumCopy(settings.appLang).title}</Txt>
        <Txt>{premiumCopy(settings.appLang).mock}</Txt>
      </GlassCard>
      <GlassCard onPress={()=>router.push('/privacy')}><Txt>{premiumCopy(settings.appLang).privacy}</Txt></GlassCard>

      <SectionTitle>{t.settings.appLang}</SectionTitle>
      <GlassCard style={{ gap: 10 }}>
        <Txt color={C.muted}>{t.settings.appLangSub}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
          {UI_LANGS.map((l: AppLang) => {
            const on = settings.appLang === l;
            return (
              <Pressable key={l} testID={`ui-lang-${l}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={langLabel(l)}
                              onPress={() => { fx.tap?.(); updateSettings({ appLang: l }); }}
                style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1.5, borderColor: on ? C.violet : 'rgba(255,255,255,0.14)', backgroundColor: on ? 'rgba(155,123,255,0.18)' : 'transparent' }}>
                <Txt v="small" color={on ? C.text : C.muted} style={{ fontFamily: on ? F.display : F.body }}>{langLabel(l)}</Txt>
              </Pressable>
            );
          })}
        </View>
        {fontState.failed ? <Txt v="small" color={C.amber}>{t.errors?.loadFailed ?? ''}</Txt> : null}
      </GlassCard>

      <SectionTitle>{t.settings.contentLang}</SectionTitle>
      <GlassCard style={{ gap: 10 }}>
        <Txt color={C.muted}>{t.settings.contentLangSub}</Txt>
        <ContentLangPicker gameId={null} value={settings.imposter.contentLang} onChange={v => updateImposterSetup({ contentLang: v })} uiLang={settings.appLang} />
      </GlassCard>

      <GlassCard>
        <ToggleRow icon={settings.muted ? 'volume-x' : 'volume-2'} label={t.settings.sound} sub={t.settings.soundSub} value={!settings.muted} onChange={v => updateSettings({ muted: !v })} />
        <ToggleRow icon="smartphone" label={nc.haptics} sub={nc.hapticsSub} value={settings.haptics} onChange={v => { if (v) fx.select(); updateSettings({ haptics: v }); }} />
      </GlassCard>

      <SectionTitle>{t.settings.age}</SectionTitle>
      <Txt v="small" color={C.muted}>{t.settings.ageSub}</Txt>
      <View style={{ gap: 10 }}>
        {LEVELS.map(l => {
          const on = settings.ageGate === l;
          return (
            <Pressable key={l} testID={`level-${l}`} onPress={() => {
              fx.select();
              if(l==='spicy'&&settings.ageGate!=='spicy'){setConfirmAge(true);return;}
              const patch: Parameters<typeof updateSettings>[0] = { ageGate: l };
              const allowed = LEVELS.indexOf(l);
              if (LEVELS.indexOf(settings.imposter.level) > allowed) patch.imposter = { ...settings.imposter, level: l };
              updateSettings(patch);
            }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20, borderWidth: 1.5, borderColor: on ? levelColor[l] : C.border, backgroundColor: on ? levelColor[l] + '18' : C.glass }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: levelColor[l], alignItems: 'center', justifyContent: 'center' }}>
                {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: levelColor[l] }} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: F.display }}>{t.settings.levels[l]}</Txt>
                <Txt v="small" color={C.muted}>{t.settings.levelDesc[l]}</Txt>
              </View>
            </Pressable>
          );
        })}
      </View>

      {settings.onboarded && (
        <GlassCard onPress={() => updateSettings({ onboarded: false, imposterHowtoSeen: false })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Feather name="help-circle" size={20} color={C.amber} />
          <Txt style={{ flex: 1 }}>{t.settings.intro}</Txt>
          <Feather name="chevron-right" size={20} color={C.muted} />
        </GlassCard>
      )}
      {__DEV__ ? (
        <GlassCard testID="dev-menu" onPress={() => router.push('/dev' as Parameters<typeof router.push>[0])} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Feather name="code" size={20} color={C.cyan} />
          <View style={{ flex: 1 }}><Txt>{nc.dev}</Txt><Txt v="small" color={C.muted}>{nc.devSub}</Txt></View>
          <Feather name="chevron-right" size={20} color={C.muted} />
        </GlassCard>
      ) : null}
      <Txt v="small" color={C.faint} center>{t.settings.about}</Txt>
      <ConfirmDialog visible={confirmAge} title={ageCopy[0]!} body={ageCopy[1]!} confirmLabel={ageCopy[2]!} onConfirm={()=>{setConfirmAge(false);updateSettings({ageGate:'spicy'});}} onCancel={()=>setConfirmAge(false)} />
    </Screen>
  );
}
