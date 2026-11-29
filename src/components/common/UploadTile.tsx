import React, { useRef, useState } from 'react';
import { Camera, FolderOpen, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CameraCaptureModal } from './CameraCaptureModal';

export interface UploadTileProps {
  icon: LucideIcon;
  title: string;
  hint?: string;
  accept: string;
  multiple?: boolean;
  files: File[];
  onChange: (files: File[]) => void;
  /** Tampilkan tombol "Kamera" untuk memotret / merekam langsung */
  camera?: 'photo' | 'video';
  /** Kamera awal: 'user' (depan) atau 'environment' (belakang) */
  facing?: 'user' | 'environment';
}

export const UploadTile: React.FC<UploadTileProps> = ({ icon: Icon, title, hint, accept, multiple, files, onChange, camera, facing }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const hasFiles = files.length > 0;

  const addFiles = (incoming: File[]) => {
    if (incoming.length === 0) return;
    onChange(multiple ? [...files, ...incoming] : incoming.slice(0, 1));
  };

  const btn =
    'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer';

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
        hasFiles ? 'border-emerald-300 bg-emerald-50/60' : 'border-dashed border-slate-300 bg-slate-50 hover:border-emerald-400'
      }`}
    >
      <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${hasFiles ? 'bg-emerald-600 text-white' : 'bg-white text-slate-500 border border-slate-200'}`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-slate-800">{title}</p>
        <p className="truncate text-[11px] text-slate-500">
          {hasFiles ? (files.length === 1 ? files[0].name : `${files.length} file dipilih`) : hint || 'Belum ada file'}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {camera && (!hasFiles || multiple) && (
          <button type="button" onClick={() => setCameraOpen(true)} title={camera === 'video' ? 'Rekam dengan kamera' : 'Foto dengan kamera'}
            className={`${btn} border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50`}>
            <Camera className="h-3.5 w-3.5" /> {camera === 'video' ? 'Rekam' : 'Kamera'}
          </button>
        )}
        {(!hasFiles || multiple) && (
          <button type="button" onClick={() => inputRef.current?.click()} title="Pilih file dari perangkat"
            className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-100`}>
            <FolderOpen className="h-3.5 w-3.5" /> File
          </button>
        )}
        {hasFiles && (
          <button type="button" onClick={() => onChange([])} title="Hapus pilihan"
            className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          addFiles(Array.from(e.target.files || []));
          e.target.value = ''; // supaya file yang sama bisa dipilih lagi
        }}
        className="hidden"
        aria-label={title}
      />

      {camera && (
        <CameraCaptureModal
          isOpen={cameraOpen}
          onClose={() => setCameraOpen(false)}
          mode={camera}
          title={title}
          facing={facing}
          onCapture={(file) => addFiles([file])}
        />
      )}
    </div>
  );
};
