import React, { useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { auditLogApi } from '../services/endpoints';
import { Pager } from '../components/ui/Pager';
import { AuditLog } from '../types';

const ACTIONS: Record<string, string> = {
  LOGIN: 'Masuk',
  CREATE: 'Tambah',
  UPDATE: 'Ubah',
  APPROVE: 'Setujui',
  REJECT: 'Tolak',
  DISBURSE: 'Cairkan',
  PAYMENT: 'Bayar',
  PRINT: 'Cetak',
  RELEASE: 'Serahkan barang',
  CHANGE_PASSWORD: 'Ganti password',
  RESET_PASSWORD: 'Reset password',
};
const ENTITIES: Record<string, string> = {
  USER: 'Pengguna',
  CUSTOMER: 'Nasabah',
  ASSET: 'Barang',
  PAYMENT: 'Pembayaran',
  PAWN_TRANSACTION: 'Transaksi gadai',
  PAWN_NOTA: 'Nota gadai',
  PAYMENT_RECEIPT: 'Bukti bayar',
};

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });
  const PAGE_SIZE = 50;

  // Audit log terus bertambah -> diambil per halaman dari server
  useEffect(() => {
    setLoading(true);
    auditLogApi
      .list('', '', page, PAGE_SIZE)
      .then((res: any) => {
        setLogs(res.data);
        setMeta({ total: res.meta?.total ?? res.data.length, total_pages: res.meta?.total_pages ?? 1 });
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Riwayat Aktivitas</h1>
        <p className="text-[13px] text-slate-500">Siapa melakukan apa, dan kapan.</p>
      </div>

      <Card className="overflow-hidden p-0 bg-white border border-slate-200">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[900px]">
            <colgroup>
            <col style={{ width: '15%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '34%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Aksi</th>
                <th>Data</th>
                <th>Alamat IP</th>
                <th>Rincian</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="text-slate-500 tabular-nums text-[12px]">{new Date(log.created_at).toLocaleString('id-ID')}</td>
                  <td className="font-semibold text-slate-800">{log.user?.username || '-'}</td>
                  <td>
                    <Badge variant={log.action === 'LOGIN' ? 'info' : log.action === 'APPROVE' ? 'success' : 'purple'}>
                      {ACTIONS[log.action] || log.action}
                    </Badge>
                  </td>
                  <td className="text-slate-700">{ENTITIES[log.entity] || log.entity}</td>
                  <td className="tabular-nums text-slate-400">{log.ip_address || '-'}</td>
                  <td className="text-slate-600 truncate max-w-xs">{log.new_value || '-'}</td>
                </tr>
              ))}
              {logs.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-[13px]">
                    Belum ada aktivitas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager page={page} totalPages={meta.total_pages} total={meta.total} pageSize={PAGE_SIZE} onPage={setPage} label="catatan" />
      </Card>
    </div>
  );
};
