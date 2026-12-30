import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, ImageUp } from 'lucide-react';
import { Alert, Button, Modal } from './ui';

export function parseCode(text) {
  const s = String(text || '').trim();
  const m = s.match(/\/trace\/([^/?#]+)/);
  const raw = m ? m[1] : s;
  try { return decodeURIComponent(raw).toUpperCase(); } catch { return raw.toUpperCase(); }
}

export default function QrScanner({ open, onClose, onResult }) {
  const ref = useRef(null);
  const [err, setErr] = useState('');
  const [running, setRunning] = useState(false);
  const id = 'ft-qr-reader';

  const done = (text) => { onResult(parseCode(text)); onClose(); };

  useEffect(() => {
    if (!open) return;
    setErr('');
    const scanner = new Html5Qrcode(id);
    ref.current = scanner;
    let cancelled = false;
    scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, (t) => { if (!cancelled) { cancelled = true; done(t); } }, () => {})
      .then(() => { if (cancelled) scanner.stop().catch(() => {}); else setRunning(true); })
      .catch(() => setErr('Không mở được camera. Bạn có thể tải ảnh mã QR lên để quét.'));
    return () => {
      cancelled = true;
      setRunning(false);
      if (scanner.isScanning) scanner.stop().then(() => scanner.clear()).catch(() => {});
    };
  }, [open]); // eslint-disable-line

  const fromFile = async (file) => {
    if (!file) return;
    const s = ref.current;
    try {
      if (s.isScanning) { await s.stop(); setRunning(false); }
      done(await s.scanFile(file, false));
    } catch {
      setErr('Không tìm thấy mã QR trong ảnh.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Quét mã QR">
      <div className="space-y-3">
        <div className="relative overflow-hidden rounded-xl bg-slate-900">
          <div id={id} className="w-full" />
          {!running && <div className="flex h-48 items-center justify-center text-slate-400"><Camera className="h-10 w-10" /></div>}
        </div>
        {err && <Alert tone="warning">{err}</Alert>}
        <label className="block">
          <input type="file" accept="image/*" className="hidden" onChange={(e) => fromFile(e.target.files[0])} />
          <span className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 text-sm font-medium hover:bg-slate-50"><ImageUp className="h-4 w-4" />Tải ảnh mã QR</span>
        </label>
        <Button variant="ghost" className="w-full" onClick={onClose}>Đóng</Button>
      </div>
    </Modal>
  );
}
