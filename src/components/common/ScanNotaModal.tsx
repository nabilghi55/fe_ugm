import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { Camera, CameraOff, Keyboard, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { findPawnByCode, toPawnNumber } from '../../utils/scanLookup';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Jika diisi: kembalikan kode hasil scan (tidak membuka transaksi) */
  onResult?: (code: string) => void;
  title?: string;
}

/**
 * Scan QR nota (SBG) nasabah -> langsung buka transaksinya.
 * Bisa pakai kamera, scanner barcode USB (bekerja seperti keyboard + Enter), atau ketik manual.
 */
export const ScanNotaModal: React.FC<Props> = ({ isOpen, onClose, onResult, title }) => {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [looking, setLooking] = useState(false);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  const lookup = async (raw: string) => {
    if (busyRef.current) return;
    const value = raw.trim();
    if (!value) return;
    if (!toPawnNumber(value)) {
      setStatus({ type: 'error', text: `"${value}" bukan kode nota UGM. Contoh: SBG-UGM-261128170530-6D24` });
      return;
    }
    if (onResult) {
      stopCamera();
      setCode('');
      setStatus(null);
      onResult(value.toUpperCase().replace(/\s+/g, ''));
      onClose();
      return;
    }
    busyRef.current = true;
    setLooking(true);
    setStatus({ type: 'info', text: `Mencari ${toPawnNumber(value)}...` });
    try {
      const pawn = await findPawnByCode(value);
      if (pawn) {
        stopCamera();
        setCode('');
        setStatus(null);
        onClose();
        navigate(`/pawn-transactions/${pawn.id}`);
      } else {
        setStatus({ type: 'error', text: `Transaksi ${toPawnNumber(value)} tidak ditemukan.` });
      }
    } catch (e: any) {
      setStatus({ type: 'error', text: e?.response?.data?.message || e?.message || 'Gagal mencari transaksi.' });
    } finally {
      busyRef.current = false;
      setLooking(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch {
      setCameraError('Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau pakai scanner USB / ketik kode.');
    }
  };

  // Loop baca QR dari kamera
  useEffect(() => {
    if (!cameraOn) return;
    let raf = 0;
    let last = '';
    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          const result = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
          if (result?.data && result.data !== last) {
            last = result.data;
            setCode(result.data);
            lookup(result.data);
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOn]);

  // Buka: fokus ke input (untuk scanner USB). Tutup: matikan kamera.
  useEffect(() => {
    if (isOpen) {
      setStatus(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title || "Scan Nota Gadai"} maxWidth="md">
      <div className="space-y-4 text-xs text-slate-800">
        <p className="text-slate-500">
          Scan QR di nota (SBG) nasabah untuk langsung membuka transaksinya: perpanjang, bayar, atau tebus.
        </p>

        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 aspect-[4/3]">
          <video ref={videoRef} playsInline muted className={`h-full w-full object-cover ${cameraOn ? '' : 'hidden'}`} />
          {cameraOn && <div className="pointer-events-none absolute inset-[18%] rounded-xl border-2 border-emerald-400/80" />}
          {!cameraOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-slate-300">
              <Camera className="h-8 w-8" />
              <button
                type="button"
                onClick={startCamera}
                className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Nyalakan Kamera
              </button>
              {cameraError && <p className="text-[11px] text-amber-300">{cameraError}</p>}
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {cameraOn && (
          <button type="button" onClick={stopCamera} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer">
            <CameraOff className="h-3.5 w-3.5" /> Matikan kamera
          </button>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(code);
          }}
          className="space-y-1"
        >
          <label className="flex items-center gap-1 font-semibold text-slate-700">
            <Keyboard className="h-3.5 w-3.5" /> Scanner USB / ketik kode
          </label>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="SBG-UGM-... atau PWN-..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono uppercase focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={looking || !code.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-4 py-2 font-semibold text-white hover:bg-slate-900 disabled:opacity-40 cursor-pointer"
            >
              {looking && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Buka
            </button>
          </div>
        </form>

        {status && (
          <p className={`rounded-lg px-3 py-2 ${status.type === 'error' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-slate-50 text-slate-600 border border-slate-200'}`}>
            {status.text}
          </p>
        )}
      </div>
    </Modal>
  );
};
