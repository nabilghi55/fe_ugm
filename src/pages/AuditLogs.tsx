import React, { useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { auditLogApi } from '../services/endpoints';
import { Pager } from '../components/ui/Pager';
import { AuditLog } from '../types';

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
    <div className="space-y-6 animate-fade-in font-sans">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">System Audit Logs & Security Trail</h1>
        <p className="text-xs text-slate-500">Pencatatan aktivitas sensitif pengguna (LOGIN, APPROVE, DISBURSE, PAYMENT, OCR_VERIFY)</p>
      </div>

      <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm">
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
                <th>Action</th>
                <th>Entitas</th>
                <th>IP Address</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="text-slate-500 font-mono text-[11px]">{new Date(log.created_at).toLocaleString('id-ID')}</td>
                  <td className="font-semibold text-slate-800">{log.user?.username || 'admin_pusat'}</td>
                  <td>
                    <Badge variant={log.action === 'LOGIN' ? 'info' : log.action === 'APPROVE' ? 'success' : 'purple'}>
                      {log.action}
                    </Badge>
                  </td>
                  <td className="font-mono font-bold text-emerald-700">{log.entity}</td>
                  <td className="font-mono text-slate-400">{log.ip_address || '127.0.0.1'}</td>
                  <td className="text-slate-600 truncate max-w-xs">{log.new_value || '-'}</td>
                </tr>
              ))}
              {logs.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-xs">
                    Belum ada catatan audit log.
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
