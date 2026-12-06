import React,{useEffect,useRef} from 'react';
export function RoomBrowser({url,onData,onError,inject,party,occasion}:{url:string;onData:(data:string)=>void;onError:()=>void;inject?:string|null;party?:string|null;occasion?:string|null}){
  const frame=useRef<HTMLIFrameElement>(null);
  const send=()=>{for(const message of [inject,party,occasion])if(message)try{frame.current?.contentWindow?.postMessage(JSON.parse(message),new URL(url).origin);}catch{/* not ready */}};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(send,[inject,party,occasion]);
  useEffect(()=>{
    const listener=(event:MessageEvent)=>{if(event.origin===new URL(url).origin&&event.source===frame.current?.contentWindow&&event.data?.type==='party-room')onData(JSON.stringify(event.data));};
    window.addEventListener('message',listener);return()=>window.removeEventListener('message',listener);
  },[url,onData]);
  return <iframe ref={frame} onLoad={send} src={url} title="Party Night room" style={{border:0,flex:1,width:'100%',height:'100%'}} onError={onError} allow="clipboard-write; web-share"/>;
}
