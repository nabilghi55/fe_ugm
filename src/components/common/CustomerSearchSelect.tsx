import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Check } from 'lucide-react';
import { customerApi } from '../../services/endpoints';
import type { Customer } from '../../types';
import { RiskBadge } from './RiskBadge';

interface Props {
  customers: Customer[]; // daftar awal yang sudah dimuat halaman
  value: string; // customer id terpilih
  onChange: (id: string) => void;
}

const matches = (c: Customer, q: string) => {
  const s = q.toLowerCase();
  return (
    c.full_name.toLowerCase().includes(s) ||
    c.nik.includes(s) ||
    c.customer_code.toLowerCase().includes(s) ||
    (c.phone || '').includes(s)
  );
};

export const CustomerSearchSelect: React.FC<Props> = ({ customers, value, onChange }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [remote, setRemote] = useState<Customer[]>([]);
  const [searching, setSearching] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  // Cari juga ke server (debounce) supaya nasabah di luar daftar awal tetap ketemu
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setRemote([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      customerApi
        .list(encodeURIComponent(q), 1, 20)
        .then((res) => setRemote(res.data || []))
        .catch(() => setRemote([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const all = useMemo(() => {
    const map = new Map<string, Customer>();
    [...customers, ...remote].forEach((c) => map.set(c.id, c));
    return Array.from(map.values());
  }, [customers, remote]);

  const selected = all.find((c) => c.id === value);
  const results = (query.trim() ? all.filter((c) => matches(c, query.trim())) : all).slice(0, 30);

  useEffect(() => setHighlight(0), [query]);

  const pick = (c: Customer) => {
    onChange(c.id);
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // jangan submit form
      if (results[highlight]) pick(results[highlight]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative" ref={boxRef}>
      {selected && !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-between gap-2 bg-emerald-50/60 border border-emerald-300 rounded-xl px-3 py-2 text-left cursor-pointer"
        >
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 truncate">
              {selected.full_name}
              {selected.risk_status && selected.risk_status !== 'LANCAR' && <RiskBadge status={selected.risk_status} note={selected.risk_note} />}
            </span>
            <span className="block text-[11px] text-slate-500 font-mono truncate">
              {selected.customer_code} · NIK {selected.nik} · {selected.phone}
            </span>
          </span>
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
            title="Ganti nasabah"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        </button>
      ) : (
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-emerald-500">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus={open}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="Cari nama, NIK, kode nasabah, atau no HP..."
            className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
          />
        </div>
      )}

      {open && (
        <div className="absolute z-30 mt-1 w-full max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {results.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onMouseEnter={() => setHighlight(i)}
              onClick={() => pick(c)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer ${
                i === highlight ? 'bg-emerald-50' : 'hover:bg-slate-50'
              }`}
            >
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-800 truncate">{c.full_name}</span>
                <span className="block text-[11px] text-slate-500 font-mono truncate">
                  {c.customer_code} · NIK {c.nik} · {c.phone}
                </span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {c.risk_status && c.risk_status !== 'LANCAR' && <RiskBadge status={c.risk_status} note={c.risk_note} />}
                {c.id === value && <Check className="w-3.5 h-3.5 text-emerald-600" />}
              </span>
            </button>
          ))}
          {results.length === 0 && (
            <p className="px-3 py-4 text-center text-xs text-slate-400">
              {searching ? 'Mencari...' : 'Nasabah tidak ditemukan. Daftarkan dulu di menu Nasabah.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
