import { useEffect, useRef } from 'react';
import { useIsTabActive } from '../components/layout/TabContext';

/**
 * Sinkronisasi data antar tab.
 * Setiap request yang mengubah data (POST/PUT/PATCH/DELETE) menaikkan "versi data".
 * Halaman yang memakai useRefreshOnActivate akan memuat ulang datanya saat tab-nya
 * dibuka lagi dan ada perubahan sejak terakhir dimuat — tanpa menghapus isi form.
 */
let dataVersion = 0;
const listeners = new Set<() => void>();

export const markDataChanged = () => {
  dataVersion += 1;
  listeners.forEach((l) => l());
};

export const useRefreshOnActivate = (refresh: () => void) => {
  const active = useIsTabActive();
  const seen = useRef(dataVersion);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  // Tab dibuka lagi -> muat ulang jika data berubah
  useEffect(() => {
    if (active && seen.current !== dataVersion) {
      seen.current = dataVersion;
      refreshRef.current();
    }
  }, [active]);

  // Saat tab sedang aktif, perubahan dari tab ini sendiri sudah ditangani halaman masing-masing
  useEffect(() => {
    const onChange = () => {
      if (active) seen.current = dataVersion;
    };
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, [active]);
};
