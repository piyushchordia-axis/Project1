import { useCallback, useEffect, useRef, useState } from 'react';
import {CloudflareRoomTransport,newestSnapshot} from '@party-night/transport';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetPartyRoomQueryKey, useGetPartyRoom, useSendPartyMessage,
  useGetPublicRoom,
  type PartyMessage, type PartyRoomSnapshot,
} from '@workspace/api-client-react';
import { authHeaders, errorStatus, errorText } from '@/lib/seats';
import { toast } from '@/lib/toast';
import {useT} from '@/lib/i18n';
import {localizeRoomError} from '@/lib/room-errors';

export type SocketStatus = 'connecting' | 'open' | 'reconnecting' | 'offline';
export type StrokePoints = [number, number][];
export type StrokeEvent = { points: StrokePoints; roundId: string };

function socketUrl(code: string, token: string, table: boolean) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/api/rooms-api/rooms/${encodeURIComponent(code)}/socket?token=${encodeURIComponent(token)}${table ? '&table=1' : ''}`;
}

/** Live room: WebSocket first, snapshot polling as fallback. Never drops the saved token on transient errors. */
export function useRoom(code: string, token: string, table: boolean) {
  const {lang}=useT(),langRef=useRef(lang);langRef.current=lang;
  const qc = useQueryClient();
  const key = getGetPartyRoomQueryKey(code);
  const [status, setStatus] = useState<SocketStatus>(navigator.onLine ? 'connecting' : 'offline');
  const [removed,setRemoved]=useState(false),removedRef=useRef(false);
  const [tableSnap, setTableSnap] = useState<PartyRoomSnapshot | null>(null);
  /** Increments on every successful socket open; drawing boards reset on change. */
  const [epoch, setEpoch] = useState(0);
  const wsOpen = status === 'open';
  const wsRef = useRef<WebSocket | null>(null);
  const tableRef=useRef(table);tableRef.current=table;
  const strokeSubs = useRef(new Set<(e: StrokeEvent) => void>());

  const query = useGetPartyRoom(code, {
    query: {
      queryKey: key,
      structuralSharing:(old,next)=>newestSnapshot(old as PartyRoomSnapshot|undefined,next as PartyRoomSnapshot),
      enabled: !!token&&!removed,
      refetchInterval: wsOpen ? false : 3000,
      refetchOnWindowFocus: true,
      retry: (count, err) => { const s = errorStatus(err); return !(s === 401 || s === 403 || s === 404) && count < 3; },
    },
    request: authHeaders(token),
  });
  const publicQuery=useGetPublicRoom(code,{
    query:{enabled:!!token&&!removed&&table&&!wsOpen,refetchInterval:3000,retry:1},
    request:authHeaders(token),
  });

  const keyRef = useRef(key); keyRef.current = key;
  useEffect(()=>{
    setTableSnap(null);
    if(wsRef.current?.readyState===WebSocket.OPEN)wsRef.current.send(JSON.stringify({type:'projection',table}));
  },[table]);
  useEffect(() => {
    removedRef.current=false;setRemoved(false);
    let ws: WebSocket | null = null, attempt = 0, timer: ReturnType<typeof setTimeout> | undefined, dead = false,lastFrame=Date.now();
    const connect = () => {
      if (dead||removedRef.current) return;
      clearTimeout(timer);
      if (!navigator.onLine) { setStatus('offline'); return; }
      try { ws = new CloudflareRoomTransport(()=>socketUrl(code, token, tableRef.current)).openSocket(); } catch { schedule(); return; }
      wsRef.current = ws;
      ws.onopen = () => {
        lastFrame=Date.now();
        attempt = 0; setStatus('open'); setEpoch(e => e + 1);
        ws?.send(JSON.stringify({type:'projection',table:tableRef.current}));
      };
      ws.onmessage = ev => {
        lastFrame=Date.now();
        try {
          const msg = JSON.parse(String(ev.data)) as { type: string; projection?:'table'|'private';data?: PartyRoomSnapshot; error?: string; points?: StrokePoints; roundId?: string };
          if(msg.type==='removed'){removedRef.current=true;setRemoved(true);ws?.close();return;}
          if(removedRef.current)return;
          if (msg.type === 'snapshot' && msg.data) {
            // Labelled server frames prevent a queued private frame becoming a public table view.
            if (msg.projection==='table') setTableSnap(old=>newestSnapshot(old??undefined,msg.data!)); else qc.setQueryData<PartyRoomSnapshot>(keyRef.current,old=>newestSnapshot(old,msg.data!));
          } else if (msg.type === 'stroke' && Array.isArray(msg.points)) {
            const e = { points: msg.points, roundId: msg.roundId ?? '' };
            strokeSubs.current.forEach(f => f(e));
          } else if (msg.type === 'error' && msg.error) toast(localizeRoomError(msg.error,langRef.current));
        } catch { /* ignore malformed frame */ }
      };
      ws.onclose = () => { ws = null; wsRef.current = null; if (!dead) schedule(); };
      ws.onerror = () => { try { ws?.close(); } catch { /* noop */ } };
    };
    const schedule = () => {
      if (dead) return;
      setStatus(navigator.onLine ? 'reconnecting' : 'offline');
      const delay = Math.min(15000, 800 * 2 ** attempt) + Math.random() * 400;
      attempt++;
      timer = setTimeout(connect, delay);
    };
    const kick = () => { if (!ws) { attempt = 0; connect(); void qc.invalidateQueries({ queryKey: keyRef.current }); } };
    const off = () => setStatus('offline');
    const vis = () => { if (document.visibilityState === 'visible') kick(); };
    window.addEventListener('online', kick);
    window.addEventListener('offline', off);
    document.addEventListener('visibilitychange', vis);
    connect();
    const heartbeat=setInterval(()=>{
      if(dead||removedRef.current||ws?.readyState!==WebSocket.OPEN)return;
      if(Date.now()-lastFrame>12000){ws.onclose=null;ws.close();setStatus('reconnecting');schedule();void qc.invalidateQueries({queryKey:keyRef.current});return;}
      ws.send(JSON.stringify({type:'projection',table:tableRef.current}));
    },4000);
    return () => {
      dead = true; clearTimeout(timer);clearInterval(heartbeat);
      window.removeEventListener('online', kick);
      window.removeEventListener('offline', off);
      document.removeEventListener('visibilitychange', vis);
      if (ws) { ws.onclose = null; ws.close(); }
      wsRef.current = null;
      setTableSnap(null);
    };
  }, [code, token, qc]);

  const send = useSendPartyMessage({ request: authHeaders(token) });
  const mutateRef = useRef(send.mutateAsync); mutateRef.current = send.mutateAsync;
  const dispatch = useCallback(async (data: PartyMessage) => {
    try {
      await mutateRef.current({ code, data });
      // Read our own write even if a proxy/hibernating socket silently lost a frame.
      await qc.invalidateQueries({ queryKey: keyRef.current });
      return true;
    } catch (e) { toast(localizeRoomError(errorText(e),langRef.current)); return false; }
  }, [code, qc]);

  /** Ephemeral drawing: socket only, never REST or storage. Returns false if the socket is down. */
  const sendStroke = useCallback((points: StrokePoints) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || points.length === 0) return false;
    for (let i = 0; i < points.length; i += 99) {
      // Overlap one point so consecutive batches join into one line.
      const chunk = points.slice(Math.max(0, i - 1), i + 99).slice(0, 100);
      ws.send(JSON.stringify({ type: 'stroke', points: chunk }));
    }
    return true;
  }, []);
  const onStroke = useCallback((f: (e: StrokeEvent) => void) => {
    strokeSubs.current.add(f);
    return () => { strokeSubs.current.delete(f); };
  }, []);

  return { query, removed,status, tableSnap:wsOpen?tableSnap:(publicQuery.data??tableSnap), dispatch, pending: send.isPending, sendStroke, onStroke, epoch };
}

export type Dispatch = ReturnType<typeof useRoom>['dispatch'];
export interface LiveLink { sendStroke: (p: StrokePoints) => boolean; onStroke: (f: (e: StrokeEvent) => void) => () => void; epoch: number; status: SocketStatus }
