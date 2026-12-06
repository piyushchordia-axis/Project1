import { useEffect, useState } from 'react';

export default function QrCode({ text }: { text: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    import('qrcode')
      .then(m => m.toDataURL(text, { margin: 1, width: 360, color: { dark: '#0B0B14', light: '#F5F5FA' } }))
      .then(url => { if (live) setSrc(url); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [text]);
  if (failed) return null;
  if (!src) return <div className="skeleton w-[168px] h-[168px]" />;
  return <img src={src} alt="QR code to join this room" width={168} height={168} className="rounded-2xl pop" data-testid="img-qr" />;
}
