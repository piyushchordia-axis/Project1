import React,{useEffect,useRef} from 'react';
import {WebView} from 'react-native-webview';
/** `inject` = bounded JSON message delivered to the guest page as a `pn-lineup` event (no credentials). */
export function RoomBrowser({url,onData,onError,inject,occasion,party}:{url:string;onData:(data:string)=>void;onError:()=>void;inject?:string|null;occasion?:string|null;party?:string|null}){
  const occJs=occasion?`try{window.__pnOccasion=${occasion};window.dispatchEvent(new CustomEvent('pn-occasion',{detail:window.__pnOccasion}));}catch(e){}true;`:null;
  const origin=new URL(url).origin;
  const ref=useRef<React.ElementRef<typeof WebView>>(null);
  const partyJs=party?`try{window.__pnParty=${party};window.dispatchEvent(new CustomEvent('pn-party',{detail:window.__pnParty}));}catch(e){}true;`:'true;';
  useEffect(()=>{ref.current?.injectJavaScript(partyJs);},[partyJs]);
  useEffect(()=>{if(inject)ref.current?.injectJavaScript(`try{window.__pnLineup=${inject};window.dispatchEvent(new CustomEvent('pn-lineup',{detail:window.__pnLineup}));}catch(e){}true;`);},[inject]);
  useEffect(()=>{if(occJs)ref.current?.injectJavaScript(occJs);},[occJs]);
  return <WebView ref={ref} injectedJavaScriptBeforeContentLoaded={partyJs} onLoadEnd={()=>{ref.current?.injectJavaScript(partyJs);if(occJs)ref.current?.injectJavaScript(occJs);if(inject)ref.current?.injectJavaScript(`try{window.__pnLineup=${inject};window.dispatchEvent(new CustomEvent('pn-lineup',{detail:window.__pnLineup}));}catch(e){}true;`);}} source={{uri:url}} style={{flex:1}} originWhitelist={[origin]} sharedCookiesEnabled
    onShouldStartLoadWithRequest={request=>request.url==='about:blank'||request.url.startsWith(`${origin}/guest/`)}
    onMessage={event=>{if(event.nativeEvent.url.startsWith(`${origin}/guest/`))onData(event.nativeEvent.data);}}
    onError={onError} onHttpError={onError} allowsInlineMediaPlayback javaScriptEnabled domStorageEnabled
    setSupportMultipleWindows={false}/>;
}
