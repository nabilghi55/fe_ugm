import React, { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus, Search, ArrowRight, Printer, Camera, Settings, MessageCircle,
  Clock, AlertTriangle, CheckCircle, RefreshCw, ChevronRight, ChevronDown,
  Filter, Calendar, DollarSign, Wallet, ShieldCheck, Car, HelpCircle, Eye, ExternalLink, QrCode
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { pawnApi, customerApi, assetApi } from '../services/endpoints';
import { NewPawnWizard } from '../components/pawn/NewPawnWizard';
import { ScanNotaModal } from '../components/common/ScanNotaModal';
import { PawnTransaction, Customer, PawnStatus, Asset, Payment, PaymentCalculation } from '../types';
import { currentPeriodLabel, fmtDate, MAX_EXTENSIONS } from '../utils/periods';
import { useAlert } from '../context/AlertContext';
import { useAuthStore } from '../store/authStore';
import { PrinterSettingsModal } from '../components/common/PrinterSettingsModal';
import { UGMReceiptModal } from '../components/common/UGMReceiptModal';
import { PaymentReceiptModal } from '../components/common/PaymentReceiptModal';
import { needsNotaPrint, unprintedPayments } from '../utils/printStatus';
import { lookupInstantEstimation, getFacebookMarketplaceUrl, CatalogItem } from '../utils/marketPriceCatalog';
import { useRefreshOnActivate } from '../utils/dataSync';
import { Pager, usePaged } from '../components/ui/Pager';
import { getAssetDisplayName } from '../utils/formatters';

export const PawnTransactions: React.FC = () => {
  const [pawns, setPawns] = useState<PawnTransaction[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState<string>('ALL');
  const [onlyOverdueFilter, setOnlyOverdueFilter] = useState(false);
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
  const [customerId, setCustomerId] = useState('');
  const [appraisalId, setAppraisalId] = useState('');
  const [categoryName, setCategoryName] = useState('Kendaraan');
  const [brandInput, setBrandInput] = useState('Honda');
  const [modelInput, setModelInput] = useState('Vario 160');
  const [licensePlateInput, setLicensePlateInput] = useState('');
  const [principalAmount, setPrincipalAmount] = useState<number>(10000000);

  // Persen & Nominal Manual
  const [adminPercent, setAdminPercent] = useState<number>(10);
  const [adminFee, setAdminFee] = useState<number>(1000000); // 10% dari pencairan
  const [interestPercent, setInterestPercent] = useState<number>(10); // 10% per 10 hari
  const [interestAmount, setInterestAmount] = useState<number>(1000000); // Nominal bunga (bisa dikurangi)
  const [tenorDays, setTenorDays] = useState<number>(10); // Default 10 hari
  const [submitting, setSubmitting] = useState(false);

  // Instant Market Price Suggestions
  const [suggestions, setSuggestions] = useState<any[]>([]);

  // Modals State
  const [isScanNotaOpen, setIsScanNotaOpen] = useState(false);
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

  // Panel Kolom Perpanjangan (Expandable / Draggable Drawer)
  const [showExtensionDrawer, setShowExtensionDrawer] = useState(false);
  const [drawerWidth, setDrawerWidth] = useState<number>(440); // default width in px

  useEffect(() => {
    customerApi.list('', 1, 100).then((res) => setCustomers(res.data)).catch(console.error);
    assetApi.list('', 1, 100).then((res) => setAssets(res.data)).catch(console.error);
    fetchPawns();
  }, [search, statusFilter]);
  useRefreshOnActivate(() => {
    customerApi.list('', 1, 100).then((res) => setCustomers(res.data)).catch(console.error);
    fetchPawns();
  });

  const fetchPawns = () => {
    setLoading(true);
    pawnApi
      .list(statusFilter, search, 1, 5000)
      .then((res) => setPawns(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  // Helper sync admin fee saat principalAmount atau adminPercent berubah
  const handlePrincipalChange = (newVal: number) => {
    setPrincipalAmount(newVal);
    const newAdmin = Math.round(newVal * (adminPercent / 100));
    setAdminFee(newAdmin);
    const newInterest = Math.round(newVal * (interestPercent / 100));
    setInterestAmount(newInterest);
  };

  const handleAdminFeeChange = (val: number) => {
    setAdminFee(val);
    if (principalAmount > 0) {
      setAdminPercent(Number(((val / principalAmount) * 100).toFixed(1)));
    }
  };

  const handleAdminPercentChange = (pct: number) => {
    setAdminPercent(pct);
    setAdminFee(Math.round(principalAmount * (pct / 100)));
  };

  const handleInterestAmountChange = (val: number) => {
    setInterestAmount(val);
    if (principalAmount > 0) {
      setInterestPercent(Number(((val / principalAmount) * 100).toFixed(1)));
    }
  };

  const handleInterestPercentChange = (pct: number) => {
    setInterestPercent(pct);
    setInterestAmount(Math.round(principalAmount * (pct / 100)));
  };

  // Real-time lookup taksiran instan saat user mengetik merk & model
  const handleModelSearchChange = (text: string) => {
    setModelInput(text);
    const matches = lookupInstantEstimation(`${brandInput} ${text}`, categoryName);
    setSuggestions(matches);
  };

  const handleSelectSuggestion = (item: any, priceMode: 'min' | 'avg' | 'max' = 'avg') => {
    setBrandInput(item.brand);
    setModelInput(item.model);
    setCategoryName(item.category);

    let chosenMarketPrice = item.marketPrice;
    if (priceMode === 'min' && item.fbMarketplaceRange?.minPrice) {
      chosenMarketPrice = item.fbMarketplaceRange.minPrice;
    } else if (priceMode === 'max' && item.fbMarketplaceRange?.maxPrice) {
      chosenMarketPrice = item.fbMarketplaceRange.maxPrice;
    } else if (item.fbMarketplaceRange?.avgPrice) {
      chosenMarketPrice = item.fbMarketplaceRange.avgPrice;
    }

    const calculatedLoan = Math.round((chosenMarketPrice * 0.70) / 10000) * 10000;
    handlePrincipalChange(calculatedLoan);
    setSuggestions([]);
    showSuccess(
      `Taksiran ${item.brand} ${item.model} (${priceMode.toUpperCase()} FB: Rp ${chosenMarketPrice.toLocaleString('id-ID')}) diterapkan. Rekomendasi Pinjaman: Rp ${calculatedLoan.toLocaleString('id-ID')}`,
      'Taksiran FB Marketplace'
    );
  };

  const handleApproveAction = async (action: 'APPROVE' | 'REJECT') => {
    if (!selectedPawn) return;
    try {
      await pawnApi.approve(selectedPawn.id, action, approvalNotes);
      setIsApproveOpen(false);
      showSuccess(
        action === 'APPROVE' ? 'Transaksi gadai berhasil disetujui (Approved)!' : 'Transaksi gadai ditolak.',
        'Persetujuan Selesai'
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
        showWarning('Pencairan berhasil, tetapi nota gagal dimuat. Cetak lewat tombol "Nota UGM" di daftar.', 'Cetak Nota Manual');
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
        showWarning('Perpanjangan berhasil, tetapi bukti bayar gagal dimuat. Cetak lewat badge di kolom status.', 'Cetak Bukti Manual');
      }
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Proses Perpanjangan');
    }
  };

  const isOverdue = (pawn: PawnTransaction) => {
    if (pawn.status === 'PAID' || pawn.status === 'RELEASED') return false;
    const due = new Date(pawn.due_date);
    const now = new Date();
    return now.getTime() > due.getTime();
  };

  // Filtered pawns
  const filteredPawns = useMemo(() => {
    return pawns.filter((p) => {
      if (onlyOverdueFilter && !isOverdue(p)) return false;
      if (periodFilter !== 'ALL') {
        const n = p.extensions?.length || 0;
        if (periodFilter === 'MAX' ? n < MAX_EXTENSIONS : n !== Number(periodFilter)) return false;
      }
      return true;
    });
  }, [pawns, onlyOverdueFilter, periodFilter]);

  const pagedPawns = usePaged(filteredPawns, 50);

  // Ekstraksi seluruh riwayat perpanjangan untuk tabel kolom perpanjangan yang bisa ditarik
  const allExtensions = useMemo(() => {
    const list: Array<{
      pawn: PawnTransaction;
      extensionNumber: number;
      oldDueDate: string;
      newDueDate: string;
      principal: number;
      adminFee: number;
      totalPaid: number;
      createdAt: string;
    }> = [];

    pawns.forEach((p) => {
      if (p.extensions && p.extensions.length > 0) {
        p.extensions.forEach((ext, idx) => {
          const adminF = ext.admin_fee_paid || Math.round(p.principal_amount * 0.10);
          list.push({
            pawn: p,
            extensionNumber: ext.extension_number || idx + 1,
            oldDueDate: ext.old_due_date,
            newDueDate: ext.new_due_date,
            principal: p.principal_amount,
            adminFee: adminF,
            totalPaid: adminF,
            createdAt: ext.created_at,
          });
        });
      } else if (p.status === 'EXTENDED' || isOverdue(p)) {
        // Mock / active perpanjangan pending
        const adminF = Math.round(p.principal_amount * 0.10);
        list.push({
          pawn: p,
          extensionNumber: 1,
          oldDueDate: p.loan_date,
          newDueDate: p.due_date,
          principal: p.principal_amount,
          adminFee: adminF,
          totalPaid: adminF,
          createdAt: p.loan_date,
        });
      }
    });

    return list;
  }, [pawns]);

  // Perhitungan total di bawah kolom perpanjangan
  const extensionSummary = useMemo(() => {
    const totalCount = allExtensions.length;
    const totalPrincipal = allExtensions.reduce((acc, curr) => acc + curr.principal, 0);
    const totalAdminFee = allExtensions.reduce((acc, curr) => acc + curr.adminFee, 0);
    const grandTotal = totalAdminFee;

    return { totalCount, totalPrincipal, totalAdminFee, grandTotal };
  }, [allExtensions]);

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const getStatusBadge = (status: PawnStatus, overdue: boolean) => {
    if (status === 'AUCTION_READY') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-900 text-white">
          SIAP LELANG
        </span>
      );
    }
    if (overdue) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse shadow-xs">
          TELAT (&gt; 10 HARI)
        </span>
      );
    }
    switch (status) {
      case 'WAITING_APPROVAL':
        return <Badge variant="warning">WAITING APPROVAL</Badge>;
      case 'APPROVED':
        return <Badge variant="info">APPROVED</Badge>;
      case 'ACTIVE':
        return <Badge variant="success">ACTIVE (10 HARI)</Badge>;
      case 'PAID':
        return <Badge variant="purple">PAID (LUNAS)</Badge>;
      case 'OVERDUE':
        return <Badge variant="danger">OVERDUE</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      {/* Top Header & Fast Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Transaksi Gadai</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
              Usaha Gadai Mandiri (UGM)
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Siklus 10 hari · Biaya admin 10% · Taksiran instan · Bukti fisik 2 lembar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Scan QR nota nasabah -> buka transaksi */}
          <button
            type="button"
            onClick={() => setIsScanNotaOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center space-x-1.5 text-xs font-bold cursor-pointer shadow-xs transition-colors"
          >
            <QrCode className="w-4 h-4 text-emerald-600" />
            <span>Scan Nota</span>
          </button>

          {/* Setting Printer dengan Kertas UGM */}
          <button
            type="button"
            onClick={() => setIsPrinterSettingsOpen(true)}
            title="Setting printer nota"
            className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Buat Transaksi Gadai Baru (kasir tidak berwenang membuat transaksi) */}
          {canCreatePawn && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center space-x-2 text-xs font-semibold cursor-pointer shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Gadai Baru</span>
          </button>
          )}
        </div>
      </div>

      {/* Filter Bar & Toggle Blok Merah */}
      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-3 flex-1">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari berdasarkan No Pawning (PWN-...), Nasabah, atau No Plat..."
            className="w-full bg-transparent border-none text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Toggle Blok Merah Nasabah Telat */}
          <button
            type="button"
            onClick={() => setOnlyOverdueFilter(!onlyOverdueFilter)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
              onlyOverdueFilter
                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Hanya yang telat</span>
          </button>

          {/* Toggle Buka/Tarik Kolom Perpanjangan */}
          <button
            type="button"
            onClick={() => setShowExtensionDrawer(!showExtensionDrawer)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
              showExtensionDrawer
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{showExtensionDrawer ? 'Tutup panel perpanjangan' : 'Panel perpanjangan'}</span>
          </button>

          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer font-medium"
            title="Saring berdasarkan periode perpanjangan"
          >
            <option value="ALL">Semua Periode</option>
            <option value="0">Periode Awal</option>
            <option value="1">Perpanjangan 1</option>
            <option value="2">Perpanjangan 2</option>
            <option value="3">Perpanjangan 3</option>
            <option value="MAX">Batas perpanjangan habis</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer font-medium"
          >
            <option value="">Semua Status</option>
            <option value="WAITING_APPROVAL">WAITING APPROVAL</option>
            <option value="APPROVED">APPROVED</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PAID">PAID</option>
            <option value="OVERDUE">OVERDUE</option>
            <option value="AUCTION_READY">SIAP LELANG</option>
          </select>
        </div>
      </Card>

      {/* Main Container with Resizable / Expandable Perpanjangan Column */}
      <div className="flex flex-col xl:flex-row gap-4 items-start">
        {/* Main Table Card */}
        <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm flex-1 w-full">
          <div className="overflow-x-auto">
            {/* Muat di layar laptop 1440px tanpa geser; di layar lebih kecil kolom Aksi tetap menempel di kanan */}
            <table className="data-table sticky-actions min-w-[1020px]">
              <colgroup>
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '21%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>No SBG / Tgl</th>
                  <th>Nasabah</th>
                  <th>Barang Agunan & No Plat</th>
                  <th>Pokok Pinjaman</th>
                  <th>Biaya Admin (10%)</th>
                  <th>Jatuh Tempo / Periode</th>
                  <th>Status</th>
                  <th className="text-right">Aksi Operasional</th>
                </tr>
              </thead>
              <tbody>
                {pagedPawns.pageItems.map((p) => {
                  const overdue = isOverdue(p);
                  const plate = p.appraisal?.asset?.license_plate;
                  const adminF = p.administration_fee || Math.round(p.principal_amount * 0.10);

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        overdue
                          ? 'bg-rose-50/90 hover:bg-rose-100 border-l-4 border-l-rose-600 font-medium'
                          : ''
                      }`}
                    >
                      {/* No SBG */}
                      <td>
                        <span className={`font-mono font-bold block ${overdue ? 'text-rose-900' : 'text-emerald-800'}`}>
                          {p.pawn_number}
                        </span>
                        <span className="text-[11px] text-slate-500">{new Date(p.loan_date).toLocaleDateString('id-ID')}</span>
                      </td>

                      {/* Nasabah (DIBLOK MERAH jika telat lewat 10 hari) */}
                      <td>
                        <div className={overdue ? 'p-1 rounded bg-rose-100 border border-rose-300 w-fit' : ''}>
                          <span className={`font-bold block ${overdue ? 'text-rose-950 font-black' : 'text-slate-900'}`}>
                            {p.customer?.full_name || 'Nasabah UGM'}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">{p.customer?.phone || p.customer?.nik}</span>
                        </div>
                      </td>

                      {/* Barang Agunan & NOMOR PLAT KENDARAAN */}
                      <td>
                        <span className="text-slate-900 font-bold block">
                          {getAssetDisplayName(p.appraisal?.asset?.brand, p.appraisal?.asset?.model)}
                        </span>
                        {plate ? (
                          <div className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 text-white font-mono font-black text-[11px] border border-slate-700 tracking-wider shadow-2xs">
                            <Car className="w-3 h-3 text-amber-400" />
                            <span>{plate}</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">{p.appraisal?.asset?.asset_code}</span>
                        )}
                      </td>

                      {/* Pokok Pinjaman */}
                      <td className="font-mono font-black text-slate-900 text-xs">
                        {formatIDR(p.principal_amount)}
                      </td>

                      {/* Biaya Admin 10% & Cair Bersih */}
                      <td>
                        <div className="space-y-0.5">
                          <span className="text-[11px] text-slate-700 block">
                            Admin (10%): <strong className="font-mono">{formatIDR(adminF)}</strong>
                          </span>
                          <span className="text-[11px] text-emerald-800 font-bold block">
                            Cair Bersih: <strong className="font-mono">{formatIDR(p.principal_amount - adminF)}</strong>
                          </span>
                        </div>
                      </td>

                      {/* Jatuh Tempo (10 Hari) */}
                      <td>
                        <span className={`font-bold text-xs ${overdue ? 'text-rose-700 font-black' : 'text-slate-800'}`}>
                          {new Date(p.due_date).toLocaleDateString('id-ID')}
                        </span>
                        <span className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          (p.extensions?.length || 0) >= MAX_EXTENSIONS ? 'border-rose-200 bg-rose-50 text-rose-700' : (p.extensions?.length || 0) > 0 ? 'border-sky-200 bg-sky-50 text-sky-700' : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}>
                          {currentPeriodLabel(p)}
                        </span>
                      </td>

                      {/* Status */}
                      <td>
                        {getStatusBadge(p.status, overdue)}
                        {needsNotaPrint(p) && (
                          <button
                            type="button"
                            onClick={() => openNota(p)}
                            className="mt-1 flex items-center gap-1 rounded-md bg-orange-100 border border-orange-300 px-1.5 py-0.5 text-[10px] font-bold text-orange-800 hover:bg-orange-200 cursor-pointer"
                          >
                            <Printer className="h-3 w-3" /> Nota belum dicetak
                          </button>
                        )}
                        {unprintedPayments(p).map((pay) => (
                          <button
                            key={pay.id}
                            type="button"
                            onClick={() => setPaymentReceipt({ pawn: p, payment: pay, autoPrint: false })}
                            className="mt-1 flex items-center gap-1 rounded-md bg-orange-100 border border-orange-300 px-1.5 py-0.5 text-[10px] font-bold text-orange-800 hover:bg-orange-200 cursor-pointer"
                          >
                            <Printer className="h-3 w-3" /> Bukti bayar belum dicetak
                          </button>
                        ))}
                      </td>

                      {/* Aksi Operasional */}
                      <td className="text-right [&>*]:m-0.5">
                        {/* Tombol Perpanjang jika telat lewat 10 hari atau aktif */}
                        {['ACTIVE', 'DUE_SOON', 'OVERDUE', 'EXTENDED'].includes(p.status) && (p.extensions?.length || 0) < MAX_EXTENSIONS && (
                          <button
                            type="button"
                            title={`Perpanjangan ${(p.extensions?.length || 0) + 1} dari ${MAX_EXTENSIONS} (+10 hari, admin 10%)`}
                            onClick={() => {
                              openExtension(p);
                            }}
                            className="px-2 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold cursor-pointer transition-colors shadow-2xs inline-flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Perpanjang {(p.extensions?.length || 0) + 1}/{MAX_EXTENSIONS}</span>
                          </button>
                        )}

                        {/* Approval untuk Alno / Manager / Admin */}
                        {p.status === 'WAITING_APPROVAL' && canApprove && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPawn(p);
                              setIsApproveOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
                          >
                            Approval
                          </button>
                        )}

                        {/* Pencairan Kasir */}
                        {p.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPawn(p);
                              setIsDisburseOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
                          >
                            Cairkan Kasir
                          </button>
                        )}

                        {/* Cetak Nota UGM 2 Lembar (Fisik) */}
                        <button
                          type="button"
                          title="Cetak Bukti Fisik 2 Lembar (Arsip UGM + Bukti Nasabah)"
                          onClick={() => openNota(p)}
                          className="px-2 py-1 rounded-lg bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-300 text-[11px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Printer className="w-3.5 h-3.5 text-pink-600" />
                          <span>Nota UGM</span>
                        </button>

                        {/* Kirim Nota Langsung ke WA Nasabah */}
                        <button
                          type="button"
                          title="Kirim Nota langsung ke WA Nasabah"
                          onClick={() => openNota(p)}
                          className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 shadow-2xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                          <span>WA</span>
                        </button>

                        {/* Detail */}
                        <button
                          type="button"
                          onClick={() => navigate(`/pawn-transactions/${p.id}`)}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-medium cursor-pointer transition-colors border border-slate-200 inline-flex items-center"
                        >
                          <span>Detail</span>
                          <ArrowRight className="w-3 h-3 ml-0.5 text-emerald-600" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={pagedPawns.page} totalPages={pagedPawns.totalPages} total={pagedPawns.total} pageSize={50} onPage={pagedPawns.setPage} label="transaksi" />
        </Card>

        {/* Kolom Perpanjangan yang Bisa Ditarik / Expandable Drawer with Grand Total Footer (Item 11) */}
        {showExtensionDrawer && (
          <div
            style={{ width: `${drawerWidth}px` }}
            className="bg-white border-2 border-slate-300 rounded-2xl shadow-lg p-4 space-y-3 shrink-0 flex flex-col justify-between max-h-[780px] sticky top-4 font-sans"
          >
            {/* Header Drawer */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-1.5">
                  <RefreshCw className="w-4 h-4 text-emerald-600" />
                  <h3 className="font-bold text-slate-900 text-sm">Kolom Perpanjangan Gadai (10 Hari)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExtensionDrawer(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Setiap perpanjangan 10 hari dikenakan biaya administrasi 10% dari pokok.
              </p>

              {/* Slider Pengatur Lebar Kolom (Bisa Ditarik) */}
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-500">
                <span>Tarik Lebar Kolom:</span>
                <input
                  type="range"
                  min="360"
                  max="620"
                  value={drawerWidth}
                  onChange={(e) => setDrawerWidth(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-ew-resize"
                />
                <span className="font-mono">{drawerWidth}px</span>
              </div>
            </div>

            {/* List Riwayat Perpanjangan */}
            <div className="overflow-y-auto max-h-[460px] space-y-2 pr-1 divide-y divide-slate-100">
              {allExtensions.length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-xs">Belum ada data perpanjangan aktif</div>
              ) : (
                allExtensions.map((ext, idx) => (
                  <div key={idx} className="pt-2 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-700">{ext.pawn.pawn_number}</span>
                      <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 font-bold text-[10px]">
                        Perpanjangan Ke-{ext.extensionNumber}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-900 font-semibold">
                      <span>{ext.pawn.customer?.full_name || 'Nasabah UGM'}</span>
                      <span className="font-mono text-emerald-800 font-bold">{formatIDR(ext.totalPaid)}</span>
                    </div>

                    {ext.pawn.appraisal?.asset?.license_plate && (
                      <span className="inline-block px-1.5 py-0.2 rounded bg-slate-900 text-white font-mono text-[10px] font-bold">
                        {ext.pawn.appraisal?.asset?.license_plate}
                      </span>
                    )}

                    <div className="text-[10px] text-slate-500 pt-0.5">
                      <span>Biaya Admin (10%): <strong className="font-mono text-slate-800">{formatIDR(ext.adminFee)}</strong></span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Sticky Grand Total Footer di Bawah Kolom Perpanjangan (Item 11) */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-2 shadow-sm border border-slate-800">
              <div className="flex items-center justify-between text-xs border-b border-slate-700 pb-1.5">
                <span className="text-slate-300 font-semibold">Total Frekuensi Perpanjang:</span>
                <span className="font-bold text-emerald-400 font-mono">{extensionSummary.totalCount} Transaksi</span>
              </div>

              <div className="text-[11px] text-slate-300">
                <div>
                  <span className="block text-[10px] text-slate-400">Total Biaya Admin (10%):</span>
                  <span className="font-mono font-bold text-emerald-300 text-sm">{formatIDR(extensionSummary.totalAdminFee)}</span>
                </div>
              </div>

              <div className="pt-1.5 border-t border-slate-700 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">GRAND TOTAL PERPANJANGAN:</span>
                <span className="text-sm font-black font-mono text-emerald-400">{formatIDR(extensionSummary.grandTotal)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <ScanNotaModal isOpen={isScanNotaOpen} onClose={() => setIsScanNotaOpen(false)} />

      {/* ================= GADAI BARU: 3 LANGKAH (NASABAH -> BARANG -> PINJAMAN) ================= */}
      <NewPawnWizard
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        customers={customers}
        onCustomerCreated={(c) => setCustomers((prev) => [c, ...prev])}
        onCreated={(_pawn, summary) => {
          setIsModalOpen(false);
          showSuccess(`Pengajuan gadai ${summary} berhasil dibuat!`, 'Transaksi Berhasil');
          fetchPawns();
        }}
        onError={(msg) => showError(msg, 'Gagal Membuat Transaksi')}
      />

      {/* ================= MODAL APPROVAL (UNTUK ALNO / ADMIN / MANAGER) ================= */}
      <Modal isOpen={isApproveOpen} onClose={() => setIsApproveOpen(false)} title="Approval Transaksi Gadai (Alno / Approver)">
        <div className="space-y-4 text-xs font-sans text-slate-800">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="text-slate-600">
              Konfirmasi persetujuan transaksi <strong className="text-emerald-700 font-mono">{selectedPawn?.pawn_number}</strong>:
            </p>
            <p>
              Nasabah: <strong>{selectedPawn?.customer?.full_name}</strong>
            </p>
            <p>
              Pokok Pinjaman: <strong className="text-emerald-800 font-mono">{formatIDR(selectedPawn?.principal_amount || 0)}</strong>
            </p>
            <p>
              Admin 10%: <strong className="font-mono">{formatIDR(selectedPawn?.administration_fee || 0)}</strong>
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Catatan Persetujuan (Notes)</label>
            <input
              type="text"
              value={approvalNotes}
              onChange={(e) => setApprovalNotes(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={() => handleApproveAction('REJECT')}
              className="px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100 cursor-pointer transition-colors"
            >
              Tolak Transaksi
            </button>
            <button
              type="button"
              onClick={() => handleApproveAction('APPROVE')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer shadow-sm transition-colors"
            >
              Setujui Transaksi (Approve)
            </button>
          </div>
        </div>
      </Modal>

      {/* ================= MODAL PERPANJANGAN 10 HARI ================= */}
      <Modal isOpen={isExtensionModalOpen} onClose={() => setIsExtensionModalOpen(false)} title="Perpanjangan Gadai Siklus 10 Hari">
        <div className="space-y-4 text-xs font-sans text-slate-800">
          <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-200 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-orange-900 text-xs">
              <Clock className="w-4 h-4 text-orange-600" />
              <span>Ketentuan Perpanjangan: Dikenakan Biaya Admin 10%</span>
            </div>
            <p className="text-slate-700 leading-relaxed text-[11px]">
              Setiap perpanjangan menambah 10 hari dengan biaya admin 10% dari pokok pinjaman. Maksimal 3x perpanjangan (total 40 hari).
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Nomor SBG:</span>
              <strong className="font-mono">{extendingPawn?.pawn_number}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Nasabah:</span>
              <strong>{extendingPawn?.customer?.full_name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Pokok Pinjaman:</span>
              <strong className="font-mono">{formatIDR(extendingPawn?.principal_amount || 0)}</strong>
            </div>
            {extCalc ? (
              <>
                <div className="flex justify-between border-t border-slate-200 pt-1 text-slate-700">
                  <span>Perpanjangan ke:</span>
                  <strong>{extCalc.extensions_used + 1} dari {extCalc.max_extensions}</strong>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Periode baru (10 hari):</span>
                  <strong>{fmtDate(extCalc.next_period_start)} – {fmtDate(extCalc.next_period_end)}</strong>
                </div>
                <div className="flex justify-between border-t-2 border-slate-300 pt-1.5 text-sm font-bold text-slate-900">
                  <span>Biaya Admin 10% Pokok:</span>
                  <span className="font-mono text-emerald-700 text-base font-black">{formatIDR(extCalc.period_fee)}</span>
                </div>
                {extCalc.extensions_left <= 0 && (
                  <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 font-semibold text-rose-700">
                    Batas {extCalc.max_extensions}x perpanjangan sudah habis. Transaksi ini harus dilunasi.
                  </p>
                )}
                {extCalc.periods_behind > 1 && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    Nasabah telat {extCalc.periods_behind} periode, setelah perpanjangan ini masih lewat jatuh tempo.
                  </p>
                )}
              </>
            ) : (
              <p className="text-slate-500">Menghitung biaya perpanjangan...</p>
            )}
          </div>

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={() => setIsExtensionModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-medium hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleProcessExtension}
              disabled={!extCalc || extCalc.extensions_left <= 0}
              className="disabled:opacity-40 bg-orange-600 hover:bg-orange-700 text-white px-5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow-sm transition-colors"
            >
              Proses Perpanjangan (+10 Hari)
            </button>
          </div>
        </div>
      </Modal>

      {/* ================= MODAL PENCAIRAN KASIR ================= */}
      <Modal isOpen={isDisburseOpen} onClose={() => setIsDisburseOpen(false)} title="Pencairan Pinjaman Kasir UGM">
        <div className="space-y-4 text-xs font-sans text-slate-800">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Metode Pencairan</label>
            <select
              value={disburseMethod}
              onChange={(e) => setDisburseMethod(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="CASH">CASH (Uang Tunai di Konter)</option>
              <option value="BANK_TRANSFER">BANK TRANSFER (Rekening Nasabah)</option>
              <option value="EWALLET">E-WALLET (GoPay / OVO / Dana)</option>
            </select>
          </div>

          {disburseMethod === 'BANK_TRANSFER' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-600">Nama Bank</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="text-xs text-slate-600">Nomor Rekening</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="1234567890"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex justify-end space-x-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsDisburseOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-medium hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDisburseAction}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer shadow-sm transition-colors"
            >
              Proses Pencairan Rp {selectedPawn?.principal_amount.toLocaleString('id-ID')}
            </button>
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
