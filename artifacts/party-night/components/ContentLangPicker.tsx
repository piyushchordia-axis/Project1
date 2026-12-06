import React from 'react';
import { Pressable, View } from 'react-native';
import { APP_LANGS, LANG_ENDONYMS, contentLangsFor, type AppLang, type ContentLang } from '@party-night/content';
import { C, F } from '@/constants/theme';
import { Txt } from '@/components/ui';
import { useContentScriptFonts } from '@/lib/fonts';

/** "Not available" note per UI language. Machine-written for regional languages; needs native review. */
const NO_CARDS: Record<AppLang, string> = {
  en: 'Greyed-out languages have no cards for this game yet.',
  hi: 'धुंधली भाषाओं में इस खेल के कार्ड अभी नहीं हैं।',
  hinglish: 'Grey wali bhashaon mein is game ke cards abhi nahi hain.',
  mr: 'फिकट दिसणाऱ्या भाषांमध्ये या खेळाची कार्डे अजून नाहीत.',
  gu: 'ઝાંખી ભાષાઓમાં આ ગેમનાં કાર્ડ હજી નથી.',
  ta: 'மங்கலாகத் தெரியும் மொழிகளில் இந்த விளையாட்டுக்கு இன்னும் அட்டைகள் இல்லை.',
  te: 'మసకగా ఉన్న భాషల్లో ఈ ఆటకు ఇంకా కార్డులు లేవు.',
  bn: 'ঝাপসা ভাষাগুলোতে এই গেমের কার্ড এখনও নেই।',
};
/** Regional packs exist only at Family level (Friends/Spicy have none). Needs native review. */
const REGIONAL_FAMILY_ONLY: Record<AppLang, string> = {
  en: "Marathi, Gujarati, Tamil, Telugu and Bengali cards are Family level only.",
  hi: "मराठी, गुजराती, तमिल, तेलुगु और बांग्ला कार्ड केवल फ़ैमिली स्तर के हैं।",
  hinglish: "Marathi, Gujarati, Tamil, Telugu aur Bangla cards sirf Family level ke hain.",
  mr: "मराठी, गुजराती, तमिळ, तेलुगू आणि बांगला कार्डे फक्त फॅमिली पातळीची आहेत.",
  gu: "મરાઠી, ગુજરાતી, તમિલ, તેલુગુ અને બાંગ્લા કાર્ડ ફક્ત ફૅમિલી સ્તરનાં છે.",
  ta: "மராத்தி, குஜராத்தி, தமிழ், தெலுங்கு, வங்காள அட்டைகள் ஃபேமிலி நிலைக்கு மட்டுமே.",
  te: "మరాఠీ, గుజరాతీ, తమిళం, తెలుగు, బంగ్లా కార్డులు ఫ్యామిలీ స్థాయికి మాత్రమే.",
  bn: "মারাঠি, গুজরাটি, তামিল, তেলুগু আর বাংলা কার্ড শুধু ফ্যামিলি স্তরের।"
};
const UNAVAILABLE: Record<AppLang, string> = {
  en: 'not available', hi: 'उपलब्ध नहीं', hinglish: 'available nahi', mr: 'उपलब्ध नाही', gu: 'ઉપલબ્ધ નથી', ta: 'கிடைக்கவில்லை', te: 'అందుబాటులో లేదు', bn: 'পাওয়া যাচ্ছে না',
};

/**
 * Card-language chooser shared by every setup screen. Lists all eight languages in their own
 * script; languages without cards for `gameId` are shown disabled so the choice is explicit.
 * Pass `gameId` = null to allow every language (e.g. global default in Settings).
 */
export function ContentLangPicker({ gameId, value, onChange, uiLang, accent = C.neonCyan, testID = 'content-lang' }: {
  gameId: string | null; value: ContentLang; onChange: (l: ContentLang) => void; uiLang: AppLang; accent?: string; testID?: string;
}) {
  useContentScriptFonts(value);
  const available = gameId ? contentLangsFor(gameId) : [...APP_LANGS];
  const someMissing = available.length < APP_LANGS.length;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
        {APP_LANGS.map(l => {
          const ok = available.includes(l), on = value === l;
          return (
            <Pressable key={l} testID={`${testID}-${l}`} disabled={!ok} onPress={() => onChange(l)}
              accessibilityRole="radio" accessibilityState={{ selected: on, disabled: !ok }}
              accessibilityLabel={ok ? LANG_ENDONYMS[l] : `${LANG_ENDONYMS[l]}, ${UNAVAILABLE[uiLang] ?? UNAVAILABLE.en}`}
              style={{ paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5,
                borderColor: on ? accent : 'rgba(255,255,255,0.14)', backgroundColor: on ? 'rgba(85,227,232,0.14)' : 'transparent', opacity: ok ? 1 : 0.38 }}>
              <Txt v="small" color={on ? C.text : C.muted} style={{ fontFamily: on ? F.display : F.body }}>{LANG_ENDONYMS[l]}</Txt>
            </Pressable>
          );
        })}
      </View>
      {someMissing ? <Txt v="small" color={C.muted}>{NO_CARDS[uiLang] ?? NO_CARDS.en}</Txt> : null}
      <Txt v="small" color={C.muted} testID={`${testID}-regional-family-only`}>{REGIONAL_FAMILY_ONLY[uiLang] ?? REGIONAL_FAMILY_ONLY.en}</Txt>
    </View>
  );
}
