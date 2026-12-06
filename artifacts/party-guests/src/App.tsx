import { lazy, Suspense, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toasts } from '@/lib/toast';
import { useT, pickCopy } from '@/lib/i18n';
import Home from '@/pages/home';
import Room from '@/pages/room';

const Tv = lazy(() => import('@/pages/tv'));
const PackPage = lazy(() => import('@/pages/pack'));
const ProfilePage = lazy(() => import('@/pages/profile'));
const PrivacyPage = lazy(() => import('@/pages/privacy'));
const DevPage = import.meta.env.DEV ? lazy(() => import('@/pages/dev')) : null;
const SantaPage = lazy(() => import('@/pages/santa'));

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 1000 } } });

function Lost() {
  const { t } = useT();
  return (
    <main className="min-h-[100dvh] grid place-items-center px-6 text-center">
      <div className="rise">
        <div className="font-display text-[96px] font-extrabold leading-none grad-text">404</div>
        <p className="font-display text-2xl font-bold mt-2">{t('notFound')}</p>
        <Link href="/" className="btn btn-primary mt-6" data-testid="link-home">{t('backHome')}</Link>
      </div>
    </main>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <RoutedErrorBoundary>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/tv/:code">{params => <Suspense fallback={<div className="skeleton m-8 h-[80dvh]" />}><Tv params={params} /></Suspense>}</Route>
            <Route path="/pack/:token">{params => <Suspense fallback={<div className="skeleton m-8 h-[60dvh]" />}><PackPage params={params} /></Suspense>}</Route>
            <Route path="/santa/:token">{params => <Suspense fallback={<div className="skeleton m-8 h-[60dvh]" />}><SantaPage params={params} /></Suspense>}</Route>
            <Route path="/profile"><Suspense fallback={<div className="skeleton m-8 h-[60dvh]" />}><ProfilePage /></Suspense></Route>
            <Route path="/privacy"><Suspense fallback={<div className="skeleton m-8 h-[60dvh]" />}><PrivacyPage /></Suspense></Route>
            {DevPage && <Route path="/dev"><Suspense fallback={<div className="skeleton m-8 h-[60dvh]" />}><DevPage /></Suspense></Route>}
            <Route path="/room/:code">{params => <Room params={params} />}</Route>
            <Route component={Lost} />
          </Switch>
          <PrivacyNotice/>
        </RoutedErrorBoundary>
      </WouterRouter>
      <Toasts />
    </QueryClientProvider>
  );
}

function PrivacyNotice(){
  const {lang}=useT();
  const text=pickCopy({hi:{
    title:'गोपनीयता और डेटा',
    body:'यह विकास संस्करण है। आपका नाम, इमोजी और सीट टोकन इसी ब्राउज़र में सहेजे जाते हैं। रूम की जानकारी स्थानीय Cloudflare सर्वर पर रहती है और बिना गतिविधि 12 घंटे बाद मिटती है। केवल आपकी गुप्त जानकारी आपके फ़ोन पर भेजी जाती है। उल्टा चेन और लाइव ड्रॉ & गेस की लकीरें सहेजी नहीं जातीं; नकली आर्टिस्ट का कैनवस अपने रूम जितना ही रहता है। कोई विज्ञापन या असली भुगतान नहीं।',
    remove:'इस ब्राउज़र की पार्टी पहचान भूलें',confirm:'इस ब्राउज़र से सभी रूम टोकन, सहेजे पैक और अनाम लाइब्रेरी कुंजी केवल यहीं से हटेंगे। सर्वर की प्रतियाँ और साझा पैक लिंक नहीं मिटते (वे हटाए, रद्द या मॉडरेट किए जाने तक रहते हैं) और इस ब्राउज़र से फिर नहीं खुलेंगे। जारी रखें?',
  },hinglish:{
    title:'Privacy aur data',
    body:'Yeh development version hai. Aapka naam, emoji aur seat token isi browser mein save hote hain. Room data local Cloudflare server par hai aur activity na ho toh 12 ghante baad mit-ta hai. Sirf apne seat ke secrets milte hain. Ulta chains aur live Draw & Guess lines save nahi hoti; Nakli Artist canvas apne room jitna hi rehta hai. Ads aur real payments nahi.',
    remove:'Is browser ki party identity bhoolo',confirm:'Is browser se saare room tokens, saved packs aur anonymous library key sirf yahin se hatenge. Server copies aur shared pack links delete nahi hote (delete, revoke ya moderate hone tak rehte hain) aur is browser se phir nahi khulenge. Jaari rakhein?',
  },en:{
    title:'Privacy & data',
    body:'Development version. Your name, emoji and seat token are saved in this browser. Room data stays in the local Cloudflare runtime and expires after 12 inactive hours. Only your private seat view is sent to you. Ulta chains and live Draw & Guess strokes are not saved; a Nakli Artist canvas lasts as long as its room. No ads or real payments.',
    remove:'Forget this browser’s party identity',confirm:'This removes all room tokens, packs saved in this browser and its anonymous library key from this browser only. Server copies and shared pack links are not deleted (they stay until deleted, revoked or moderated) and can no longer be reached from this browser. Continue?',
  }},lang);
  return <footer className="mx-auto max-w-lg px-5 pb-8"><details className="card p-4"><summary className="cursor-pointer">{text.title}</summary><p className="muted mt-3">{text.body}</p>
    <button className="btn btn-ghost mt-3" onClick={()=>{
      if(!window.confirm(text.confirm))return;
      for(const key of Object.keys(localStorage))if(key.startsWith('pn-seat:')||key==='pn-name'||key==='pn-emoji'||key==='pn-anon-key'||key==='pn-browser-packs')localStorage.removeItem(key);
      window.location.assign(import.meta.env.BASE_URL);
    }}>{text.remove}</button></details></footer>;
}

export default App;
