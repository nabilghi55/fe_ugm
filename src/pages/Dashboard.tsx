import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { NativeTrendChart } from '../components/charts/NativeCharts';
import { Skeleton } from '../components/ui/Skeleton';
import { dashboardApi, reportApi, ReportSummary } from '../services/endpoints';
import { useRefreshOnActivate } from '../utils/dataSync';
import { useAuthStore } from '../store/authStore';
import { DashboardSummary } from '../types';

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const formatIDR = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

export const Dashboard: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [report, setReport] = useState<ReportSummary | null>(null);
  const role = useAuthStore((st) => st.user?.role);
  // Grafik memakai data laporan: hanya role yang boleh melihat laporan (tanpa request yang pasti ditolak)
  const reportDenied = !['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(role || '');

  const load = () => {
    dashboardApi
      .getSummary()
      .then((data) => setSummary(data))
      .catch((error) => console.error(error))
      .finally(() => setLoading(false));
    // Grafik 7 hari terakhir & komposisi agunan dari data asli (hanya untuk role yang boleh melihat laporan)
    const to = new Date();
    const from = new Date(to.getTime() - 6 * 86_400_000);
    if (!reportDenied) {
      reportApi.summary(isoDate(from), isoDate(to)).then(setReport).catch((e) => console.error(e));
    }
  };
  useEffect(load, []);
  useRefreshOnActivate(load);

  const trendData = (report?.daily || []).map((d) => ({
    name: DAY_NAMES[new Date(d.day + 'T00:00:00').getDay()],
    pencairan: d.disbursed,
    pembayaran: d.collected,
  }));
  const catTotal = (report?.categories || []).reduce((n, c) => n + c.count, 0);
  const categoryData = (report?.categories || []).map((c) => ({
    name: c.category,
    value: catTotal ? Math.round((c.count / catTotal) * 100) : 0,
    count: c.count,
  }));

  const coverageRatio = useMemo(() => {
    if (!summary?.total_loan_outstanding) return 0;
    return Math.round((summary.total_asset_market_value / summary.total_loan_outstanding) * 100);
  }, [summary]);

  const currentDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-72 rounded-md" />
        <Skeleton className="h-64 w-full rounded-[10px]" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-[10px] lg:col-span-2" />
          <Skeleton className="h-80 rounded-[10px]" />
        </div>
      </div>
    );
  }

  const kpis = [
    { label: 'Pinjaman berjalan', value: formatIDR(summary?.total_loan_outstanding || 0), note: `${summary?.active_loans_count || 0} gadai aktif` },
    { label: 'Pendapatan bulan ini', value: formatIDR(summary?.income_month || 0), note: `Total sejak awal ${formatIDR(summary?.income_total || 0)}` },
    { label: 'Uang masuk hari ini', value: formatIDR(summary?.today_payment || 0), note: 'Perpanjangan dan pelunasan' },
    { label: 'Uang keluar hari ini', value: formatIDR(summary?.today_net_cash_out || 0), note: `Pokok ${formatIDR(summary?.today_disbursement || 0)}` },
  ];

  const facts: { label: string; value: string; to?: string }[] = [
    { label: 'Nilai taksiran agunan', value: formatIDR(summary?.total_asset_market_value || 0) },
    { label: 'Agunan dibanding pinjaman', value: coverageRatio ? `${coverageRatio}%` : '-' },
    { label: 'Admin awal bulan ini', value: formatIDR(summary?.income_admin_awal || 0) },
    { label: 'Admin perpanjangan bulan ini', value: formatIDR(summary?.income_extensions || 0) },
    { label: 'Barang di gudang', value: String(summary?.stored_assets_count || 0), to: '/inventory' },
    { label: 'Nasabah terdaftar', value: String(summary?.total_customers || 0), to: '/customers' },
    { label: 'Gadai selesai', value: String(summary?.completed_loans_count || 0) },
  ];

  const overdue = summary?.overdue_count || 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="page-title">Dashboard</h1>
        <p className="text-[13px] text-slate-500">{currentDate}</p>
      </div>

      {overdue > 0 && (
        <Link to="/overdue" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800 hover:bg-red-100">
          <span><strong className="font-semibold">{overdue} gadai</strong> sudah lewat jatuh tempo</span>
          <span className="shrink-0 font-medium">Lihat daftar</span>
        </Link>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-[13px] text-slate-500">{kpi.label}</p>
            <p className="mt-2 truncate text-[22px] font-semibold leading-tight text-slate-900" title={kpi.value}>{kpi.value}</p>
            <p className="mt-1.5 truncate text-[12px] text-slate-500">{kpi.note}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <section className="rounded-lg border border-slate-200 bg-white p-5" aria-labelledby="cashflow-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="cashflow-title" className="text-[15px] font-semibold text-slate-900">Arus kas 7 hari terakhir</h2>
            <div className="flex gap-4 text-[12px] text-slate-600">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#f97316]" />Pencairan</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#2563eb]" />Pembayaran</span>
            </div>
          </div>
          <div className="mt-4 h-[290px]">
            {reportDenied ? (
              <p className="pt-24 text-center text-[13px] text-slate-500">Grafik hanya untuk Owner, Manager, dan Admin.</p>
            ) : !report ? (
              <p className="pt-24 text-center text-[13px] text-slate-500">Memuat grafik…</p>
            ) : trendData.every((d) => !d.pencairan && !d.pembayaran) ? (
              <p className="pt-24 text-center text-[13px] text-slate-500">Belum ada pencairan atau pembayaran dalam 7 hari terakhir.</p>
            ) : (
              <NativeTrendChart
                labels={trendData.map((item) => item.name)}
                series={[
                  { name: 'Pencairan', values: trendData.map((item) => item.pencairan), color: '#f97316' },
                  { name: 'Pembayaran', values: trendData.map((item) => item.pembayaran), color: '#2563eb' },
                ]}
                formatValue={formatIDR}
                ariaLabel="Grafik pencairan dan pembayaran selama tujuh hari"
              />
            )}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5" aria-labelledby="facts-title">
          <h2 id="facts-title" className="text-[15px] font-semibold text-slate-900">Rincian</h2>
          <dl className="mt-3 divide-y divide-slate-100 text-[13px]">
            {facts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-500">{fact.to ? <Link to={fact.to} className="hover:text-blue-700 hover:underline">{fact.label}</Link> : fact.label}</dt>
                <dd className="text-right font-medium text-slate-900">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {categoryData.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-5" aria-labelledby="category-title">
          <h2 id="category-title" className="text-[15px] font-semibold text-slate-900">Jenis barang pada gadai aktif</h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {categoryData.map((category) => (
              <li key={category.name} className="text-[13px]">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-700">{category.name}</span>
                  <span className="text-slate-500">{category.count} barang, {category.value}%</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                  <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${category.value}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
