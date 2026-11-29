import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, CalendarDays, CircleAlert, PackageCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NativeDonut, NativeTrendChart } from '../components/charts/NativeCharts';
import { Skeleton } from '../components/ui/Skeleton';
import { dashboardApi, reportApi, ReportSummary } from '../services/endpoints';
import { useRefreshOnActivate } from '../utils/dataSync';
import { useAuthStore } from '../store/authStore';
import { DashboardSummary } from '../types';

const CATEGORY_COLORS = ['#126447', '#3b7c6a', '#bd8124', '#64748b', '#b4533c', '#7c3aed'];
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
  const categoryData = (report?.categories || []).map((c, i) => ({
    name: c.category,
    value: catTotal ? Math.round((c.count / catTotal) * 100) : 0,
    color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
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

  return (
    <div className="animate-fade-in space-y-7">
      <div className="flex flex-col gap-4 border-b border-slate-300 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Dashboard Operasional</h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-slate-600">
            Ringkasan pinjaman berjalan, agunan, dan arus kas dari data transaksi.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
          <CalendarDays className="h-4 w-4 text-[#126447]" strokeWidth={1.8} />
          <span className="capitalize">{currentDate}</span>
        </div>
      </div>

      <section className="overflow-hidden rounded-[10px] bg-[#17261f] text-white" aria-labelledby="portfolio-title">
        <div className="grid lg:grid-cols-[1.35fr_2fr]">
          <div className="border-b border-white/10 p-6 sm:p-8 lg:border-b-0 lg:border-r">
            <p id="portfolio-title" className="eyebrow text-emerald-200/65">
              Total Outstanding
            </p>
            <p className="mt-4 text-[clamp(2rem,4vw,3.4rem)] font-medium leading-none tracking-[-0.05em] tabular-nums">
              {formatIDR(summary?.total_loan_outstanding || 0)}
            </p>
            <div className="mt-8 flex items-center gap-2 text-[11px] text-emerald-100/70">
              <ArrowUpRight className="h-4 w-4 text-emerald-300" />
              <span>Portofolio aktif terpantau lintas cabang</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4">
            <div className="border-b border-r border-white/10 p-5 sm:border-b-0 sm:p-6">
              <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">Gadai Aktif</p>
              <p className="mt-3 text-2xl font-semibold tracking-[-0.03em] tabular-nums">{summary?.active_loans_count || 0}</p>
              <p className="mt-2 text-[10px] text-white/45">kontrak berjalan</p>
            </div>
            <div className="border-b border-white/10 p-5 sm:border-b-0 sm:border-r sm:p-6">
              <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">Nilai Agunan</p>
              <p className="mt-3 text-[15px] font-semibold leading-snug tabular-nums">{formatIDR(summary?.total_asset_market_value || 0)}</p>
              <p className="mt-2 text-[10px] text-white/45">harga taksiran · {coverageRatio}% dari pinjaman</p>
            </div>
            <div className="border-r border-white/10 p-5 sm:p-6">
              <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">Pendapatan Bulan Ini</p>
              <p className="mt-3 text-[15px] font-semibold leading-snug tabular-nums">{formatIDR(summary?.income_month || 0)}</p>
              <p className="mt-2 text-[10px] leading-relaxed text-white/45" title="Biaya admin 10% saat pencairan + biaya admin tiap perpanjangan / periode telat">
                admin awal {formatIDR(summary?.income_admin_awal || 0)}
                <br />
                perpanjangan {formatIDR(summary?.income_extensions || 0)}
                <br />
                total sejak awal {formatIDR(summary?.income_total || 0)}
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">Lewat Jatuh Tempo</p>
              <p className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#ffb4a3] tabular-nums">{summary?.overdue_count || 0}</p>
              <Link to="/overdue" className="mt-2 inline-flex items-center gap-1 text-[10px] text-[#ffb4a3] hover:text-white">
                Tinjau risiko <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>

        <div className="grid border-t border-white/10 sm:grid-cols-3">
          {[
            ['Uang Keluar Hari Ini', `${formatIDR(summary?.today_net_cash_out || 0)} (pokok ${formatIDR(summary?.today_disbursement || 0)})`],
            ['Uang Masuk Hari Ini', formatIDR(summary?.today_payment || 0)],
            ['Pinjaman Selesai', `${summary?.completed_loans_count || 0} kontrak`],
          ].map(([label, value], index) => (
            <div key={label} className={`flex items-center justify-between px-6 py-4 ${index < 2 ? 'border-b border-white/10 sm:border-b-0 sm:border-r' : ''}`}>
              <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-white/45">{label}</span>
              <span className="text-[12px] font-semibold tabular-nums">{value}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(310px,0.85fr)]">
        <section className="rounded-[10px] border border-slate-200 bg-white" aria-labelledby="cashflow-title">
          <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 id="cashflow-title" className="text-[14px] font-semibold text-slate-950">Arus kas 7 hari</h2>
              <p className="mt-1 text-[11px] text-slate-500">Pencairan dibanding pembayaran masuk</p>
            </div>
            <div className="flex gap-4 text-[10px] font-medium text-slate-600">
              <span className="flex items-center gap-1.5"><span className="h-1 w-5 rounded-full bg-[#ea580c]" />Pencairan</span>
              <span className="flex items-center gap-1.5"><span className="h-1 w-5 rounded-full bg-[#059669]" />Pembayaran</span>
            </div>
          </div>

          <div className="h-[330px] px-2 pb-4 pt-6 sm:px-5">
            {reportDenied ? (
              <p className="pt-20 text-center text-xs text-slate-400">Grafik arus kas hanya untuk Admin / Manager.</p>
            ) : trendData.length === 0 ? (
              <p className="pt-20 text-center text-xs text-slate-400">Memuat grafik...</p>
            ) : (
            <NativeTrendChart
              labels={trendData.map((item) => item.name)}
              series={[
                { name: 'Pencairan', values: trendData.map((item) => item.pencairan), color: '#ea580c', fill: '#fdba74' },
                { name: 'Pembayaran', values: trendData.map((item) => item.pembayaran), color: '#059669', fill: '#6ee7b7' },
              ]}
              formatValue={formatIDR}
              ariaLabel="Grafik pencairan dan pembayaran selama tujuh hari"
            />
            )}
          </div>
        </section>

        <section className="rounded-[10px] border border-slate-200 bg-white" aria-labelledby="category-title">
          <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
            <h2 id="category-title" className="text-[14px] font-semibold text-slate-950">Komposisi agunan</h2>
            <p className="mt-1 text-[11px] text-slate-500">Sebaran barang pada gadai aktif</p>
          </div>
          <div className="grid items-center gap-3 p-5 sm:grid-cols-[150px_1fr] xl:grid-cols-1 2xl:grid-cols-[150px_1fr]">
            <div className="mx-auto">
              <NativeDonut items={categoryData} value={catTotal} label="gadai aktif" />
            </div>
            <div className="space-y-2.5">
              {categoryData.length === 0 && <p className="text-[11px] text-slate-400">{reportDenied ? 'Hanya untuk Admin / Manager.' : 'Belum ada gadai aktif.'}</p>}
              {categoryData.map((category) => (
                <div key={category.name} className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: category.color }} />
                    {category.name}
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">{category.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section className="grid border-y border-slate-300 md:grid-cols-3" aria-label="Ringkasan operasional">
        <Link to="/customers" className="group flex items-center gap-4 border-b border-slate-300 px-2 py-5 transition-colors duration-150 hover:bg-white md:border-b-0 md:border-r md:px-5">
          <Users className="h-5 w-5 text-[#126447]" strokeWidth={1.7} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Nasabah Terdaftar</p>
            <p className="mt-1 text-lg font-semibold text-slate-950 tabular-nums">{summary?.total_customers || 0}</p>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#126447]" />
        </Link>
        <Link to="/inventory" className="group flex items-center gap-4 border-b border-slate-300 px-2 py-5 transition-colors duration-150 hover:bg-white md:border-b-0 md:border-r md:px-5">
          <PackageCheck className="h-5 w-5 text-[#126447]" strokeWidth={1.7} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Barang di Gudang</p>
            <p className="mt-1 text-lg font-semibold text-slate-950 tabular-nums">{summary?.stored_assets_count || 0}</p>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#126447]" />
        </Link>
        <Link to="/overdue" className="group flex items-center gap-4 px-2 py-5 transition-colors duration-150 hover:bg-white md:px-5">
          <CircleAlert className="h-5 w-5 text-[#b42318]" strokeWidth={1.7} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Butuh Tindakan</p>
            <p className="mt-1 text-lg font-semibold text-[#b42318] tabular-nums">{summary?.overdue_count || 0}</p>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#b42318]" />
        </Link>
      </section>
    </div>
  );
};
