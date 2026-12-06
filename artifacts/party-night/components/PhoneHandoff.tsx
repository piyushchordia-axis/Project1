import React from 'react';
import { WebView } from 'react-native-webview';

// Embedded reCAPTCHA frames needed by the phone verification page. Top-level navigation never leaves trusted paths.
const FRAME_OK = ['https://www.google.com/recaptcha/', 'https://www.gstatic.com/recaptcha/', 'https://recaptcha.google.com/recaptcha/'];
const TOP_PATHS = ['/guest/profile', '/guest/privacy'];

export function trustedTop(url: string, origin: string) {
  try {
    const u = new URL(url);
    return u.origin === origin && TOP_PATHS.some(p => u.pathname === p || u.pathname === `${p}/`);
  } catch { return false; }
}

export function PhoneHandoff({ url, origin, onLoadState, onHandoff, onBlocked }: { url: string; origin: string; title: string; body: string; onLoadState(s: 'loading' | 'ready' | 'error'): void; onHandoff(data: string, fromUrl: string): void; onBlocked(): void }) {
  return (
    <WebView
      testID="phone-webview"
      source={{ uri: url }}
      style={{ flex: 1, backgroundColor: 'transparent' }}
      originWhitelist={['https://*']}
      incognito
      setSupportMultipleWindows={false}
      onLoadStart={() => onLoadState('loading')}
      onLoadEnd={() => onLoadState('ready')}
      onError={() => onLoadState('error')}
      onHttpError={e => { if (e.nativeEvent.statusCode >= 500) onLoadState('error'); }}
      onShouldStartLoadWithRequest={req => {
        if (req.url === 'about:blank' || req.url.startsWith('about:srcdoc')) return true;
        if (req.isTopFrame === false) return FRAME_OK.some(p => req.url.startsWith(p)) || trustedTop(req.url, origin);
        if (trustedTop(req.url, origin)) return true;
        onBlocked();
        return false;
      }}
      onMessage={e => onHandoff(e.nativeEvent.data, e.nativeEvent.url)}
    />
  );
}
