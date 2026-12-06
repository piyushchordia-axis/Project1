import { useLocation } from 'wouter';
import { ChevronLeft } from 'lucide-react';
import { useTr } from '@/lib/i18n';

export default function Privacy() {
  const[,go]=useLocation();
  const tr = useTr();
  const sections: [string, string][] = [
    [tr('Playing without a profile', 'बिना प्रोफ़ाइल खेलना', 'Bina profile khelna'), tr('Active rooms expire after 12 idle hours. Public names and results remain in the party history; private active-game data is removed.', 'सक्रिय रूम 12 घंटे निष्क्रिय रहने पर समाप्त होते हैं। सार्वजनिक नाम और नतीजे पार्टी इतिहास में रहते हैं; चालू खेल का निजी डेटा हट जाता है।', 'Active room 12 idle ghante baad expire hota hai. Public naam aur results party history mein rehte hain; active game ka private data hat jaata hai.')],
    [tr('Optional phone profile', 'वैकल्पिक फ़ोन प्रोफ़ाइल', 'Optional phone profile'), tr('If you choose to save a profile, your phone number is used only to verify it is you. We store your display name, avatar and totals (games, wins, points) so they carry to your next party.', 'अगर आप प्रोफ़ाइल सहेजते हैं, तो फ़ोन नंबर सिर्फ़ आपकी पहचान जाँचने के लिए है। हम नाम, अवतार और कुल आँकड़े (खेल, जीत, अंक) रखते हैं ताकि अगली पार्टी में साथ रहें।', 'Profile save karne par phone number sirf verify karne ke liye hai. Hum naam, avatar aur totals (games, wins, points) rakhte hain taaki agli party mein saath rahein.')],
    [tr('Age and consent', 'उम्र और सहमति', 'Umar aur consent'), tr('Profiles are for adults 18 and over. Marketing messages are separate and off unless you tick that box. Kids parties never show profile offers.', 'प्रोफ़ाइल 18+ वयस्कों के लिए है। मार्केटिंग संदेश अलग हैं और तभी आते हैं जब आप वह बॉक्स चुनें। किड्स पार्टी में प्रोफ़ाइल का सुझाव कभी नहीं आता।', 'Profiles 18+ adults ke liye hain. Marketing alag hai aur tabhi jab aap woh box tick karo. Kids party mein profile offer kabhi nahi aata.')],
    [tr('Deleting', 'मिटाना', 'Delete karna'), tr('Delete your profile any time from the profile page. This removes the saved name, avatar and stats from our server. Your anonymous room seat and results already shared with a party stay with that party.', 'प्रोफ़ाइल पेज से कभी भी प्रोफ़ाइल मिटाएँ। इससे सर्वर से नाम, अवतार और आँकड़े हटेंगे। आपकी अनाम रूम सीट और पार्टी के साथ साझा नतीजे उसी पार्टी के पास रहेंगे।', 'Profile page se kabhi bhi delete karo. Server se naam, avatar aur stats hatenge. Anonymous seat aur party ke shared results us party ke paas rahenge.')],
    [tr('What we never do', 'हम क्या कभी नहीं करते', 'Hum kya kabhi nahi karte'), tr('No ads, no selling data, and your phone number is never shown to other players or on the TV.', 'कोई विज्ञापन नहीं, डेटा की बिक्री नहीं, और आपका नंबर कभी दूसरे खिलाड़ियों या टीवी पर नहीं दिखता।', 'Koi ads nahi, data bechna nahi, aur aapka number kabhi doosre players ya TV pe nahi dikhta.')],
  ];
  return (
    <main className="mx-auto max-w-lg px-5 pt-6 pb-16 min-h-[100dvh]">
      <button onClick={()=>{if(history.length>1)history.back();else go('/');}} className="btn btn-ghost btn-sm !px-2.5" aria-label={tr('Back', 'वापस', 'Wapas')} data-testid="link-home"><ChevronLeft size={18} /></button>
      <h1 className="font-display text-4xl font-extrabold mt-6 rise">{tr('Privacy policy', 'गोपनीयता नीति', 'Privacy policy')}</h1>
      <p className="muted mt-3">{tr('No marketing messages are sent by this build.','इस बिल्ड से कोई मार्केटिंग संदेश नहीं भेजा जाता।','Is build se koi marketing message nahi jaata.')}</p>
      <div className="flex flex-col gap-3 mt-6">
        {sections.map(([h, b], i) => <section key={i} className="card p-5 rise" style={{ animationDelay: `${i * 50}ms` }}><h2 className="font-display text-xl font-bold">{h}</h2><p className="muted mt-1">{b}</p></section>)}
      </div>
    </main>
  );
}
