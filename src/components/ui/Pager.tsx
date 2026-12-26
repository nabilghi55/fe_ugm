import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Paginasi di sisi browser untuk daftar yang sudah dimuat semua */
export const usePaged = <T,>(items: T[], pageSize = 50) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  // Kembali ke halaman 1 bila filter mengubah jumlah data
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [items.length, totalPages, page]);
  const start = (page - 1) * pageSize;
  return { page, setPage, totalPages, pageItems: items.slice(start, start + pageSize), total: items.length, start };
};

interface PagerProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPage: (p: number) => void;
  label?: string;
}

export const Pager: React.FC<PagerProps> = ({ page, totalPages, total, pageSize, onPage, label = 'data' }) => {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const btn = 'inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[13px] text-slate-600">
      <span>
        Menampilkan <strong>{from}–{to}</strong> dari <strong>{total}</strong> {label}
      </span>
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <button type="button" className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya
          </button>
          <span className="px-1">Hal. {page} / {totalPages}</span>
          <button type="button" className={btn} disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
            Berikutnya <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
