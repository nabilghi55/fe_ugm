import React, { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, Printer, Search, Settings } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { pawnApi, customerApi } from '../services/endpoints';
import { NewPawnWizard } from '../components/pawn/NewPawnWizard';
import { PawnTransaction, Customer, Payment, PaymentCalculation } from '../types';
import { currentPeriodLabel, fmtDate, MAX_EXTENSIONS, periodFee } from '../utils/periods';
import { daysUntil } from '../utils/dueReminders';
import { isLate, isRunning, pawnStatus } from '../utils/pawnStatus';
import { useAlert } from '../context/AlertContext';
import { useAuthStore } from '../store/authStore';
import { PrinterSettingsModal } from '../components/common/PrinterSettingsModal';
import { UGMReceiptModal } from '../components/common/UGMReceiptModal';
import { PaymentReceiptModal } from '../components/common/PaymentReceiptModal';
import { needsNotaPrint, unprintedPayments } from '../utils/printStatus';
import { useRefreshOnActivate } from '../utils/dataSync';
import { Pager, usePaged } from '../components/ui/Pager';
import { getAssetDisplayName } from '../utils/formatters';

type ViewKey = 'ALL' | 'WAITING' | 'APPROVED' | 'RUNNING' | 'LATE' | 'PAID' | 'AUCTION';

const VIEWS: { key: ViewKey; label: string; match: (p: PawnTransaction) => boolean }[] = [
  { key: 'ALL', label: 'Semua', match: () => true },
  { key: 'WAITING', label: 'Menunggu persetujuan', match: (p) => p.status === 'WAITING_APPROVAL' },
  { key: 'APPROVED', label: 'Siap dicairkan', match: (p) => p.status === 'APPROVED' },
  { key: 'RUNNING', label: 'Berjalan', match: isRunning },
  { key: 'LATE', label: 'Telat', match: isLate },
  { key: 'PAID', label: 'Lunas', match: (p) => ['PAID', 'READY_FOR_RELEASE', 'RELEASED'].includes(p.status) },
  { key: 'AUCTION', label: 'Lelang', match: (p) => ['AUCTION_READY', 'AUCTIONED'].includes(p.status) },
];

const Rows: React.FC<{ items: [string, React.ReactNode][] }> = ({ items }) => (
  <dl className="space-y-2">
    {items.map(([label, value]) => (
      <div key={label} className="flex justify-between gap-4">
        <dt className="text-slate-500">{label}</dt>
        <dd className="min-w-0 text-right text-slate-900">{value || '-'}</dd>
      </div>
    ))}
  </dl>
);

export const PawnTransactions: React.FC = () => {
  const [pawns, setPawns] = useState<PawnTransaction[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ViewKey>('ALL');
  const [periodFilter, setPeriodFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  // User auth state
  const { user } = useAuthStore();
  const canCreatePawn = ['SUPER_ADMIN', 'ADMIN', 'APPRAISER', 'MANAGER'].includes(user?.role || '');
  const canApprove =
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'ADMIN' ||
    user?.role === 'MANAGER' ||
    user?.role === 'APPRAISER' ||
    user?.username?.toLowerCase() === 'alno';

  // Alert Hook
  const { showSuccess, showError, showWarning } = useAlert();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (new URLSearchParams(location.search).get('new') === '1') {
      setIsModalOpen(true);
      navigate('/pawn-transactions', { replace: true });
    }
  }, [location.search, navigate]);

  // Create Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Modals State
  const [isPrinterSettingsOpen, setIsPrinterSettingsOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [selectedPawnForReceipt, setSelectedPawnForReceipt] = useState<PawnTransaction | null>(null);
  const [receiptAutoPrint, setReceiptAutoPrint] = useState(false);
  const [paymentReceipt, setPaymentReceipt] = useState<{ pawn: PawnTransaction; payment: Payment; autoPrint: boolean } | null>(null);

  const openNota = (p: PawnTransaction, autoPrint = false) => {
    setSelectedPawnForReceipt(p);
    setReceiptAutoPrint(autoPrint);
    setIsReceiptOpen(true);
  };

  // Tandai nota SBG / bukti bayar sudah dicetak, lalu segarkan daftar
  const markNotaPrinted = (p: PawnTransaction) => {
    pawnApi.markPrinted(p.id).then(() => fetchPawns()).catch(console.error);
    setSelectedPawnForReceipt((cur) => (cur && cur.id === p.id ? { ...cur, nota_printed_at: cur.nota_printed_at || new Date().toISOString() } : cur));
  };
  const markPaymentPrinted = (p: PawnTransaction, pay: Payment) => {
    pawnApi.markPrinted(p.id, pay.id).then(() => fetchPawns()).catch(console.error);
    setPaymentReceipt((cur) =>
      cur ? { ...cur, payment: { ...cur.payment, receipt_printed_at: cur.payment.receipt_printed_at || new Date().toISOString() } } : cur
    );
  };

  // Approval Modal State
  const [selectedPawn, setSelectedPawn] = useState<PawnTransaction | null>(null);
  const [isApproveOpen, setIsApproveOpen] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState('Disetujui sesuai limit persetujuan');

  // Disbursement Modal State
  const [isDisburseOpen, setIsDisburseOpen] = useState(false);
  const [disburseMethod, setDisburseMethod] = useState('CASH');
  const [bankName, setBankName] = useState('BCA');
  const [accountNumber, setAccountNumber] = useState('');

  // Perpanjangan Modal State
  const [isExtensionModalOpen, setIsExtensionModalOpen] = useState(false);
  const [extendingPawn, setExtendingPawn] = useState<PawnTransaction | null>(null);
  const [extCalc, setExtCalc] = useState<PaymentCalculation | null>(null);

  const openExtension = (p: PawnTransaction) => {
    setExtendingPawn(p);
    setExtCalc(null);
    setIsExtensionModalOpen(true);
    pawnApi
      .getPaymentCalc(p.id)
      .then(setExtCalc)
      .catch(() => setExtCalc(null));
  };

  const [showExtensions, setShowExtensions] = useState(false);

  useEffect(() => {
    customerApi.list('', 1, 100).then((res) => setCustomers(res.data)).catch(console.error);
    fetchPawns();
  }, [search]);
  useRefreshOnActivate(() => {
    customerApi.list('', 1, 100).then((res) => setCustomers(res.data)).catch(console.error);
    fetchPawns();
  });

  const fetchPawns = () => {
    setLoading(true);
    pawnApi
      .list('', search, 1, 5000)
      .then((res) => setPawns(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  const handleApproveAction = async (action: 'APPROVE' | 'REJECT') => {
    if (!selectedPawn) return;
    try {
      await pawnApi.approve(selectedPawn.id, action, approvalNotes);
      setIsApproveOpen(false);
      showSuccess(
        action === 'APPROVE' ? 'Transaksi disetujui. Selanjutnya kasir bisa mencairkan pinjaman.' : 'Transaksi gadai ditolak.',
        'Persetujuan tersimpan'
      );
      fetchPawns();
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Approval');
    }
  };

  const handleDisburseAction = async () => {
    if (!selectedPawn) return;
    try {
      await pawnApi.disburse(selectedPawn.id, disburseMethod, bankName, accountNumber);
      setIsDisburseOpen(false);
      fetchPawns();
      // Langsung buka & cetak nota SBG supaya tidak lupa diberikan ke nasabah
      try {
        openNota(await pawnApi.get(selectedPawn.id), true);
      } catch {
        showWarning('Pencairan berhasil, tetapi nota gagal dimuat. Cetak lewat tombol printer di daftar.', 'Cetak Nota Manual');
      }
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Pencairan Kasir');
    }
  };

  // Proses Perpanjangan 10 Hari (Dikenakan Biaya Admin 10%)
  const handleProcessExtension = async () => {
    if (!extendingPawn || !extCalc || extCalc.extensions_left <= 0) return;
    try {
      const payment = await pawnApi.processPayment(extendingPawn.id, 'EXTENSION_PAYMENT', extCalc.period_fee, 'CASH');
      setIsExtensionModalOpen(false);
      fetchPawns();
      // Langsung buka & cetak bukti perpanjangan (berisi jatuh tempo baru)
      try {
        setPaymentReceipt({ pawn: await pawnApi.get(extendingPawn.id), payment, autoPrint: true });
      } catch {
        showWarning('Perpanjangan berhasil, tetapi bukti bayar gagal dimuat. Cetak lewat tautan di kolom status.', 'Cetak Bukti Manual');
      }
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Proses Perpanjangan');
    }
  };

  const viewCounts = useMemo(
    () => Object.fromEntries(VIEWS.map((v) => [v.key, pawns.filter(v.match).length])) as Record<ViewKey, number>,
    [pawns]
  );

  const filteredPawns = useMemo(() => {
    const match = VIEWS.find((v) => v.key === view)!.match;
    return pawns.filter((p) => {
      if (!match(p)) return false;
      if (periodFilter === 'ALL') return true;
      const n = p.extensions?.length || 0;
      return periodFilter === 'MAX' ? n >= MAX_EXTENSIONS : n === Number(periodFilter);
    });
  }, [pawns, view, periodFilter]);

  const pagedPawns = usePaged(filteredPawns, 50);

  // Hanya perpanjangan yang benar-benar sudah dibayar
  const extensionRows = useMemo(
    () =>
      pawns
        .flatMap((pawn) =>
          (pawn.extensions || []).map((ext, idx) => ({
            pawn,
            number: ext.extension_number || idx + 1,
            newDueDate: ext.new_due_date,
            createdAt: ext.created_at,
            fee: ext.admin_fee_paid || periodFee(pawn),
          }))
        )
        .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()),
    [pawns]
  );
  const extensionTotal = extensionRows.reduce((sum, row) => sum + row.fee, 0);

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const openDetail = (p: PawnTransaction) => navigate(`/pawn-transactions/${p.id}`);

  // Satu tombol utama per baris, sesuai langkah berikutnya untuk transaksi itu
  const nextAction = (p: PawnTransaction): { label: string; title?: string; primary?: boolean; run: () => void } | null => {
    if (p.status === 'WAITING_APPROVAL' && canApprove)
      return { label: 'Periksa', primary: true, run: () => { setSelectedPawn(p); setIsApproveOpen(true); } };
    if (p.status === 'APPROVED')
      return { label: 'Cairkan', primary: true, run: () => { setSelectedPawn(p); setIsDisburseOpen(true); } };
    const used = p.extensions?.length || 0;
    if (isRunning(p) && used < MAX_EXTENSIONS)
      return { label: 'Perpanjang', title: `Perpanjangan ${used + 1} dari ${MAX_EXTENSIONS}, tambah 10 hari`, run: () => openExtension(p) };
    return null;
  };

  const dueNote = (p: PawnTransaction) => {
    if (!isRunning(p)) return null;
    const d = daysUntil(p.due_date);
    if (d < 0) return { text: `Lewat ${-d} hari`, className: 'text-red-600' };
    if (d === 0) return { text: 'Hari ini', className: 'text-amber-700' };
    return { text: `${d} hari lagi`, className: d <= 3 ? 'text-amber-700' : 'text-slate-500' };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="page-title">Transaksi Gadai</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowExtensions(true)} className="btn btn-secondary">
            Riwayat perpanjangan
          </button>
          <button
            type="button"
            onClick={() => setIsPrinterSettingsOpen(true)}
            title="Pengaturan printer"
            aria-label="Pengaturan printer"
            className="btn btn-secondary w-9 px-0"
          >
            <Settings className="h-4 w-4" />
          </button>
          {canCreatePawn && (
            <button type="button" onClick={() => setIsModalOpen(true)} className="btn btn-primary">
              <Plus className="h-4 w-4" /> Gadai baru
            </button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3" role="group" aria-label="Saring status">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              aria-pressed={view === v.key}
              onClick={() => setView(v.key)}
              className={`flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-2.5 text-[13px] transition-colors ${
                view === v.key ? 'border-blue-600 font-medium text-blue-700' : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {v.label}
              <span className={v.key === 'LATE' && viewCounts.LATE > 0 ? 'font-medium text-red-600' : 'text-slate-400'}>{viewCounts[v.key]}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 border-b border-slate-200 p-3 sm:flex-row">
          <label className="relative min-w-0 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Cari transaksi"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="No. transaksi, nasabah, atau plat"
              className="field w-full pl-9"
            />
          </label>
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            aria-label="Saring periode perpanjangan"
            className="field cursor-pointer sm:ml-auto"
          >
            <option value="ALL">Semua periode</option>
            <option value="0">Periode awal</option>
            <option value="1">Perpanjangan 1</option>
            <option value="2">Perpanjangan 2</option>
            <option value="3">Perpanjangan 3</option>
            <option value="MAX">Batas perpanjangan habis</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table sticky-actions min-w-[1040px] [&_td]:px-3 [&_th]:px-3">
            <colgroup>
              <col style={{ width: '204px' }} />
              <col />
              <col />
              <col style={{ width: '142px' }} />
              <col style={{ width: '116px' }} />
              <col style={{ width: '184px' }} />
              <col style={{ width: '166px' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Transaksi</th>
                <th>Nasabah</th>
                <th>Barang</th>
                <th className="text-right">Pinjaman</th>
                <th>Jatuh tempo</th>
                <th>Status</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {pagedPawns.pageItems.map((p) => {
                const asset = p.appraisal?.asset;
                const late = isLate(p);
                const status = late && p.status !== 'OVERDUE' ? pawnStatus({ status: 'OVERDUE' }) : pawnStatus(p);
                const due = dueNote(p);
                const used = p.extensions?.length || 0;
                const action = nextAction(p);
                const unpaidPrints = unprintedPayments(p);

                return (
                  <tr key={p.id} onClick={() => openDetail(p)} className="cursor-pointer">
                    <td>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); openDetail(p); }}
                        className="block max-w-full truncate font-medium text-slate-900 hover:text-blue-700"
                        title={p.pawn_number}
                      >
                        {p.pawn_number}
                      </button>
                      <span className="text-[12px] text-slate-500">{fmtDate(p.loan_date)}</span>
                    </td>
                    <td>
                      <span className="block truncate text-slate-900" title={p.customer?.full_name}>{p.customer?.full_name || '-'}</span>
                      <span className="text-[12px] text-slate-500">{p.customer?.phone || p.customer?.nik}</span>
                    </td>
                    <td>
                      <span className="block truncate text-slate-900">{getAssetDisplayName(asset?.brand, asset?.model)}</span>
                      <span className="text-[12px] text-slate-500">{asset?.license_plate || asset?.category?.name || asset?.asset_code}</span>
                    </td>
                    <td className="text-right">
                      <span className="block font-medium text-slate-900">{formatIDR(p.principal_amount)}</span>
                      <span className="text-[12px] text-slate-500">Admin {formatIDR(periodFee(p))}</span>
                    </td>
                    <td>
                      <span className="block text-slate-900">{fmtDate(p.due_date)}</span>
                      {due && <span className={`text-[12px] ${due.className}`}>{due.text}</span>}
                    </td>
                    <td>
                      <Badge variant={status.variant}>{status.label}</Badge>
                      {used > 0 && <span className="mt-1 block text-[12px] text-slate-500">{currentPeriodLabel(p)}</span>}
                      {needsNotaPrint(p) && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); openNota(p); }}
                          className="mt-1 block text-left text-[12px] text-amber-700 hover:underline"
                        >
                          Nota belum dicetak
                        </button>
                      )}
                      {unpaidPrints.map((pay) => (
                        <button
                          key={pay.id}
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setPaymentReceipt({ pawn: p, payment: pay, autoPrint: false }); }}
                          className="mt-1 block text-left text-[12px] text-amber-700 hover:underline"
                        >
                          Bukti belum dicetak
                        </button>
                      ))}
                    </td>
                    <td onClick={(e) => e.stopPropagation()} className="cursor-default">
                      <div className="flex items-center justify-end gap-1.5">
                        {action && (
                          <button type="button" title={action.title} onClick={action.run} className={`btn h-8 px-3 ${action.primary ? 'btn-primary' : 'btn-secondary'}`}>
                            {action.label}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openNota(p)}
                          title="Cetak nota atau kirim ke WhatsApp"
                          aria-label={`Nota ${p.pawn_number}`}
                          className="btn btn-secondary h-8 w-8 px-0"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredPawns.length === 0 && (
                <tr className="hover:!bg-white">
                  <td colSpan={7} className="!static !py-14 text-center text-slate-500">
                    {loading
                      ? 'Memuat transaksi…'
                      : pawns.length === 0 && !search
                        ? 'Belum ada transaksi gadai.'
                        : 'Tidak ada transaksi yang cocok.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager page={pagedPawns.page} totalPages={pagedPawns.totalPages} total={pagedPawns.total} pageSize={50} onPage={pagedPawns.setPage} label="transaksi" />
      </Card>

      <Modal isOpen={showExtensions} onClose={() => setShowExtensions(false)} title="Riwayat perpanjangan" maxWidth="4xl">
        {extensionRows.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-slate-500">Belum ada perpanjangan.</p>
        ) : (
          <div className="-m-5">
            <div className="max-h-[56vh] overflow-auto">
              <table className="data-table min-w-[720px]">
                <thead className="sticky top-0">
                  <tr>
                    <th>Tanggal</th>
                    <th>Transaksi</th>
                    <th>Nasabah</th>
                    <th>Perpanjangan</th>
                    <th>Jatuh tempo baru</th>
                    <th className="text-right">Biaya admin</th>
                  </tr>
                </thead>
                <tbody>
                  {extensionRows.map((row) => (
                    <tr key={`${row.pawn.id}-${row.number}`}>
                      <td>{fmtDate(row.createdAt)}</td>
                      <td className="truncate" title={row.pawn.pawn_number}>{row.pawn.pawn_number}</td>
                      <td className="truncate">{row.pawn.customer?.full_name || '-'}</td>
                      <td>{row.number} dari {MAX_EXTENSIONS}</td>
                      <td>{fmtDate(row.newDueDate)}</td>
                      <td className="text-right">{formatIDR(row.fee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between border-t border-slate-200 px-5 py-3.5 text-[14px]">
              <span className="text-slate-600">Total {extensionRows.length} perpanjangan</span>
              <strong className="font-semibold text-slate-900">{formatIDR(extensionTotal)}</strong>
            </div>
          </div>
        )}
      </Modal>

      {/* ================= GADAI BARU: 3 LANGKAH (NASABAH -> BARANG -> PINJAMAN) ================= */}
      <NewPawnWizard
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        customers={customers}
        onCustomerCreated={(c) => setCustomers((prev) => [c, ...prev])}
        onCreated={(_pawn, summary) => {
          setIsModalOpen(false);
          showSuccess(`Pengajuan gadai ${summary} tersimpan dan menunggu persetujuan.`, 'Gadai baru tersimpan');
          fetchPawns();
        }}
        onError={(msg) => showError(msg, 'Gagal Membuat Transaksi')}
      />

      <Modal isOpen={isApproveOpen} onClose={() => setIsApproveOpen(false)} title="Persetujuan gadai" maxWidth="md">
        <div className="space-y-5 text-[13px] text-slate-700">
          <Rows
            items={[
              ['Transaksi', selectedPawn?.pawn_number],
              ['Nasabah', selectedPawn?.customer?.full_name],
              ['Barang', getAssetDisplayName(selectedPawn?.appraisal?.asset?.brand, selectedPawn?.appraisal?.asset?.model)],
              ['Pokok pinjaman', formatIDR(selectedPawn?.principal_amount || 0)],
              ['Biaya admin', formatIDR(selectedPawn?.administration_fee || 0)],
            ]}
          />
          <label className="block">
            <span className="mb-1.5 block font-medium">Catatan</span>
            <input type="text" value={approvalNotes} onChange={(e) => setApprovalNotes(e.target.value)} className="field w-full" />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => handleApproveAction('REJECT')} className="btn btn-danger">Tolak</button>
            <button type="button" onClick={() => handleApproveAction('APPROVE')} className="btn btn-primary">Setujui</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isExtensionModalOpen} onClose={() => setIsExtensionModalOpen(false)} title="Perpanjang gadai" maxWidth="md">
        <div className="space-y-5 text-[13px] text-slate-700">
          <Rows
            items={[
              ['Transaksi', extendingPawn?.pawn_number],
              ['Nasabah', extendingPawn?.customer?.full_name],
              ['Pokok pinjaman', formatIDR(extendingPawn?.principal_amount || 0)],
              ...(extCalc
                ? ([
                    ['Perpanjangan', `${Math.min(extCalc.extensions_used + 1, extCalc.max_extensions)} dari ${extCalc.max_extensions}`],
                    ['Periode baru', `${fmtDate(extCalc.next_period_start)} – ${fmtDate(extCalc.next_period_end)}`],
                  ] as [string, string][])
                : []),
            ]}
          />
          {extCalc ? (
            <>
              <div className="flex items-baseline justify-between border-t border-slate-200 pt-4">
                <span>Biaya admin yang dibayar</span>
                <strong className="text-[18px] font-semibold text-slate-900">{formatIDR(extCalc.period_fee)}</strong>
              </div>
              {extCalc.extensions_left <= 0 && (
                <p className="rounded-md bg-red-50 px-3 py-2 text-red-700">Batas {extCalc.max_extensions}x perpanjangan sudah habis. Transaksi ini harus dilunasi.</p>
              )}
              {extCalc.periods_behind > 1 && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">
                  Nasabah telat {extCalc.periods_behind} periode. Setelah diperpanjang sekali, gadai ini masih lewat jatuh tempo.
                </p>
              )}
            </>
          ) : (
            <p className="text-slate-500">Menghitung biaya…</p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIsExtensionModalOpen(false)} className="btn btn-secondary">Batal</button>
            <button type="button" onClick={handleProcessExtension} disabled={!extCalc || extCalc.extensions_left <= 0} className="btn btn-primary">
              Perpanjang 10 hari
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isDisburseOpen} onClose={() => setIsDisburseOpen(false)} title="Cairkan pinjaman" maxWidth="md">
        <div className="space-y-5 text-[13px] text-slate-700">
          <Rows
            items={[
              ['Transaksi', selectedPawn?.pawn_number],
              ['Nasabah', selectedPawn?.customer?.full_name],
              ['Pokok pinjaman', formatIDR(selectedPawn?.principal_amount || 0)],
              ['Biaya admin (dipotong)', formatIDR(selectedPawn?.administration_fee || 0)],
            ]}
          />
          <div className="flex items-baseline justify-between border-t border-slate-200 pt-4">
            <span>Diterima nasabah</span>
            <strong className="text-[18px] font-semibold text-slate-900">
              {formatIDR((selectedPawn?.principal_amount || 0) - (selectedPawn?.administration_fee || 0))}
            </strong>
          </div>
          <label className="block">
            <span className="mb-1.5 block font-medium">Metode</span>
            <select value={disburseMethod} onChange={(e) => setDisburseMethod(e.target.value)} className="field w-full cursor-pointer">
              <option value="CASH">Tunai</option>
              <option value="BANK_TRANSFER">Transfer bank</option>
              <option value="EWALLET">E-wallet</option>
            </select>
          </label>
          {disburseMethod === 'BANK_TRANSFER' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block font-medium">Bank</span>
                <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="field w-full" />
              </label>
              <label className="block">
                <span className="mb-1.5 block font-medium">No. rekening</span>
                <input type="text" inputMode="numeric" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="field w-full" />
              </label>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIsDisburseOpen(false)} className="btn btn-secondary">Batal</button>
            <button type="button" onClick={handleDisburseAction} className="btn btn-primary">Cairkan</button>
          </div>
        </div>
      </Modal>

      {/* Setting Printer Kertas UGM Modal */}
      <PrinterSettingsModal
        isOpen={isPrinterSettingsOpen}
        onClose={() => setIsPrinterSettingsOpen(false)}
      />

      {/* Nota Fisik 2 Lembar & WA Modal */}
      <UGMReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        pawn={selectedPawnForReceipt}
        autoPrint={receiptAutoPrint}
        onPrinted={() => selectedPawnForReceipt && markNotaPrinted(selectedPawnForReceipt)}
      />

      {/* Bukti pembayaran (perpanjangan / pelunasan) */}
      <PaymentReceiptModal
        isOpen={!!paymentReceipt}
        onClose={() => setPaymentReceipt(null)}
        pawn={paymentReceipt?.pawn || null}
        payment={paymentReceipt?.payment || null}
        autoPrint={paymentReceipt?.autoPrint}
        onPrinted={() => paymentReceipt && markPaymentPrinted(paymentReceipt.pawn, paymentReceipt.payment)}
      />
    </div>
  );
};
