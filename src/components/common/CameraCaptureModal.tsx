import React, { useEffect, useRef, useState } from 'react';
import { Camera, Circle, RefreshCw, Square, SwitchCamera } from 'lucide-react';
import { Modal } from '../ui/Modal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  mode: 'photo' | 'video';
  title: string;
  /** Kamera awal: 'user' = depan (selfie), 'environment' = belakang */
  facing?: 'user' | 'environment';
  onCapture: (file: File) => void;
}

const MAX_VIDEO_SECONDS = 120;

/** Ambil foto / rekam video langsung dari kamera (webcam laptop atau kamera HP). */
export const CameraCaptureModal: React.FC<Props> = ({ isOpen, onClose, mode, title, facing = 'environment', onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [facingMode, setFacingMode] = useState(facing);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<{ file: File; url: string } | null>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const startStream = async () => {
    setError('');
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: mode === 'video',
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        await videoRef.current.play();
      }
    } catch {
      setError('Kamera tidak bisa dibuka. Izinkan akses kamera (dan mikrofon untuk video) di browser, atau gunakan tombol "File".');
    }
  };

  // Buka/tutup kamera mengikuti modal & arah kamera
  useEffect(() => {
    if (isOpen && !result) startStream();
    if (!isOpen) {
      stopStream();
      setResult(null);
      setRecording(false);
      setSeconds(0);
    }
    return () => stopStream();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, facingMode]);

  // Timer rekaman + batas durasi
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_VIDEO_SECONDS) stopRecording();
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' });
        stopStream();
        setResult({ file, url: URL.createObjectURL(blob) });
      },
      'image/jpeg',
      0.9
    );
  };

  const startRecording = () => {
    if (!streamRef.current) return;
    const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    const mimeType = types.find((t) => (window as any).MediaRecorder?.isTypeSupported?.(t)) || '';
    try {
      const rec = new MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      rec.onstop = () => {
        // Buang parameter codec ("video/webm;codecs=...") supaya server mengenali formatnya
        const baseType = (rec.mimeType || 'video/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: baseType });
        const ext = baseType === 'video/mp4' ? 'mp4' : 'webm';
        const file = new File([blob], `video-${Date.now()}.${ext}`, { type: baseType });
        stopStream();
        setResult({ file, url: URL.createObjectURL(blob) });
      };
      rec.start(1000);
      recorderRef.current = rec;
      setSeconds(0);
      setRecording(true);
    } catch {
      setError('Browser ini tidak mendukung rekam video. Gunakan tombol "File" untuk mengunggah video.');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.state === 'recording' && recorderRef.current.stop();
    setRecording(false);
  };

  const retake = () => {
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    startStream();
  };

  const accept = () => {
    if (!result) return;
    onCapture(result.file);
    onClose();
  };

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <Modal isOpen={isOpen} onClose={() => { stopRecording(); onClose(); }} title={title} maxWidth="xl">
      <div className="space-y-3 text-xs text-slate-800">
        <div className="relative overflow-hidden rounded-xl bg-slate-900 aspect-video">
          {result ? (
            mode === 'photo' ? (
              <img src={result.url} alt="Hasil foto" className="h-full w-full object-contain" />
            ) : (
              <video src={result.url} controls className="h-full w-full object-contain" />
            )
          ) : (
            <video ref={videoRef} playsInline muted className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`} />
          )}
          {recording && (
            <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> REC {mmss}
            </span>
          )}
          {error && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-amber-300">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {!result ? (
            <>
              <button
                type="button"
                disabled={recording}
                onClick={() => setFacingMode((f) => (f === 'user' ? 'environment' : 'user'))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <SwitchCamera className="h-4 w-4" /> Ganti kamera
              </button>
              {mode === 'photo' ? (
                <button type="button" onClick={takePhoto} disabled={!!error}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer">
                  <Camera className="h-4 w-4" /> Ambil Foto
                </button>
              ) : recording ? (
                <button type="button" onClick={stopRecording}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 font-semibold text-white hover:bg-rose-700 cursor-pointer">
                  <Square className="h-4 w-4 fill-white" /> Berhenti ({mmss})
                </button>
              ) : (
                <button type="button" onClick={startRecording} disabled={!!error}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-40 cursor-pointer">
                  <Circle className="h-4 w-4 fill-white" /> Mulai Rekam
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" onClick={retake}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200 cursor-pointer">
                <RefreshCw className="h-4 w-4" /> Ulangi
              </button>
              <button type="button" onClick={accept}
                className="rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700 cursor-pointer">
                Pakai {mode === 'photo' ? 'Foto' : 'Video'} Ini
              </button>
            </>
          )}
        </div>
        {mode === 'video' && !result && <p className="text-[11px] text-slate-500">Maksimal {MAX_VIDEO_SECONDS / 60} menit. Suara ikut terekam.</p>}
      </div>
    </Modal>
  );
};
