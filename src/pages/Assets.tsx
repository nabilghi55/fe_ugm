import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Image as ImageIcon, Search, User, FileText } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { pawnStatus } from '../utils/pawnStatus';
import { Badge } from '../components/ui/Badge';
import { assetApi, pawnApi } from '../services/endpoints';
import { useRefreshOnActivate } from '../utils/dataSync';
import { Asset, PawnTransaction } from '../types';

const CONDITION_LABEL: Record<string, string> = { GOOD: 'Baik', FAIR: 'Cukup', POOR: 'Kurang', BROKEN: 'Rusak', EXCELLENT: 'Sangat Baik' };

// Katalog barang (hanya lihat). Barang baru diinput lewat "Gadai Baru" supaya selalu
// terhubung ke nasabah & transaksinya.
export const Assets: React.FC = () => {
  const navigate = useNavigate();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [pawns, setPawns] = useState<PawnTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = () => {
    Promise.all([assetApi.list('', 1, 500), pawnApi.list('', '', 1, 1000)])
      .then(([a, p]) => {
        setAssets(a.data || []);
        setPawns(p.data || []);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useRefreshOnActivate(load);

  // asset_id -> transaksi terbaru yang memakai barang itu
  const pawnByAsset = useMemo(() => {
    const map = new Map<string, PawnTransaction>();
    pawns.forEach((p) => {
      const id = p.appraisal?.asset_id;
      if (id && !map.has(id)) map.set(id, p);
    });
    return map;
  }, [pawns]);

  const shown = assets.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const p = pawnByAsset.get(a.id);
    return [a.asset_code, a.brand, a.model, a.license_plate, a.serial_number, p?.customer?.full_name, p?.pawn_number]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Barang Gadai</h1>
          <p className="text-[13px] text-slate-500">Semua barang jaminan beserta pemilik dan nomor transaksinya</p>
        </div>
        <button
          onClick={() => navigate('/pawn-transactions?new=1')}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-md flex items-center space-x-2 text-[13px] font-semibold cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Gadai Baru</span>
        </button>
      </div>

      <Card className="p-4 flex items-center space-x-3 bg-white border border-slate-200">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode barang, merk, model, plat, nama nasabah, atau no transaksi..."
          className="w-full bg-transparent border-none text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none"
        />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {shown.map((asset) => {
          const pawn = pawnByAsset.get(asset.id);
          const photo = asset.photos?.find((p) => p.image_type !== 'VIDEO' && p.view_url);
          return (
            <Card key={asset.id} className="space-y-3 bg-white border border-slate-200 hover:border-blue-300 transition-colors">
              <div className="h-40 bg-slate-100 rounded-md overflow-hidden relative border border-slate-200">
                {photo ? (
                  <img src={photo.view_url} alt={asset.model} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                    <ImageIcon className="w-8 h-8 mb-1" />
                    <span className="text-[12px]">Belum ada foto</span>
                  </div>
                )}
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/90 text-[11px] tabular-nums text-blue-800 font-semibold border border-blue-200">
                  {asset.asset_code}
                </span>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-blue-700 block">{asset.category?.name || '-'}</span>
                <h3 className="text-base font-semibold text-slate-800">{asset.brand} {asset.model}</h3>
                <p className="text-[13px] text-slate-500">{asset.variant || ''}</p>
                {asset.license_plate && (
                  <span className="block text-[12px] text-slate-500">
                    {asset.license_plate}
                  </span>
                )}
              </div>

              {/* Pemilik & transaksi */}
              {pawn ? (
                <button
                  type="button"
                  onClick={() => navigate(`/pawn-transactions/${pawn.id}`)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-left hover:border-blue-300 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
                    <User className="h-3.5 w-3.5 text-slate-400" /> {pawn.customer?.full_name || '-'}
                  </span>
                  <span className="flex items-center gap-1.5 text-[12px] text-slate-500 tabular-nums">
                    <FileText className="h-3.5 w-3.5 text-slate-400" /> {pawn.pawn_number} · {pawnStatus(pawn).label}
                  </span>
                </button>
              ) : (
                <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-800">
                  Belum terhubung ke transaksi gadai
                </p>
              )}

              <div className="flex items-center justify-between text-[13px] pt-2 border-t border-slate-100">
                <span className="text-slate-500">Kondisi</span>
                <Badge variant={asset.physical_condition === 'EXCELLENT' || asset.physical_condition === 'GOOD' ? 'success' : 'warning'}>
                  {CONDITION_LABEL[asset.physical_condition] || asset.physical_condition || '-'}
                </Badge>
              </div>
            </Card>
          );
        })}
        {!loading && shown.length === 0 && (
          <p className="col-span-full py-12 text-center text-[13px] text-slate-400">
            {assets.length === 0 ? 'Belum ada barang. Klik "Gadai Baru" untuk menginput nasabah & barang sekaligus.' : 'Barang tidak ditemukan.'}
          </p>
        )}
      </div>
    </div>
  );
};
