import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera, Car, Check, ChevronLeft, ChevronRight, Contact2 as IdCard, ExternalLink, FileSignature,
  Package, UserPlus, Users, Video, Wallet,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CustomerSearchSelect } from '../common/CustomerSearchSelect';
import { DynamicChecklist, ChecklistItem, getCategoryPreset } from '../common/DynamicChecklist';
import { UploadTile } from '../common/UploadTile';
import { NewCustomerFields, NewCustomerData, useNikDuplicate } from '../customer/NewCustomerFields';
import { assetApi, customerApi, pawnApi, settingsApi, storageApi } from '../../services/endpoints';
import { lookupInstantEstimation, getFacebookMarketplaceUrl } from '../../utils/marketPriceCatalog';
import type { AssetCategory, Customer, PawnTransaction } from '../../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customers: Customer[];
  onCustomerCreated: (c: Customer) => void;
  onCreated: (pawn: PawnTransaction, summary: string) => void;
  onError: (message: string) => void;
}

type Step = 1 | 2 | 3;

const formatIDR = (val: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);

// Nama kategori di database -> nama kategori di katalog taksiran instan
const toCatalogCategory = (dbName = '') => (dbName === 'Smartphone' ? 'Handphone' : dbName === 'Kamera' ? 'Elektronik' : dbName);
const isVehicleCat = (name = '') => /kendaraan|motor|mobil/i.test(name);
const isGoldCat = (name = '') => /emas|gold|perhiasan/i.test(name);

const SEVERITY: Record<string, number> = { GOOD: 0, FAIR: 1, POOR: 2, BROKEN: 3 };

const inputCls =
  'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500';
const labelCls = 'text-xs font-semibold text-slate-700';

export const NewPawnWizard: React.FC<Props> = ({
  isOpen, onClose, customers, onCustomerCreated, onCreated, onError,
}) => {
  const [step, setStep] = useState<Step>(1);

  // ---- Langkah 1: Nasabah
  const [custMode, setCustMode] = useState<'existing' | 'new'>('existing');
  const [customerId, setCustomerId] = useState('');
  const [nik, setNik] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState('MALE');
  const [phone, setPhone] = useState('');
  const [occupation, setOccupation] = useState('');
  const [address, setAddress] = useState('');
  const [ktpFile, setKtpFile] = useState<File | null>(null);
  const [formPhotoFile, setFormPhotoFile] = useState<File | null>(null);

  // ---- Langkah 2: Barang
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [variant, setVariant] = useState('');
  const [serial, setSerial] = useState('');
  const [plate, setPlate] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [inspections, setInspections] = useState<ChecklistItem[]>([]);
  const [assetPhotos, setAssetPhotos] = useState<File[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [appliedEstimate, setAppliedEstimate] = useState<string>('');

  // ---- Langkah 3: Taksiran & Pinjaman
  const [marketRef, setMarketRef] = useState<number>(0); // referensi harga pasar (marketplace / katalog)
  const [conditionAdj, setConditionAdj] = useState<number>(0); // penyesuaian kondisi (%)
  const [appraiserPrice, setAppraiserPrice] = useState<number>(0); // harga taksiran final penaksir
  const [appraiserNotes, setAppraiserNotes] = useState('');
  const [ltv, setLtv] = useState<number>(70); // LTV seragam dari pengaturan
  const [principalManual, setPrincipalManual] = useState(false);
  const [principal, setPrincipal] = useState<number>(0);
  const [adminPercent, setAdminPercent] = useState<number>(10);
  const [adminFee, setAdminFee] = useState<number>(0);
  const [tenorDays, setTenorDays] = useState<number>(10);

  // ---- Submit (disimpan agar "coba lagi" tidak membuat nasabah/barang dobel)
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState('');
  const [createdCustomerId, setCreatedCustomerId] = useState('');
  const [createdAssetId, setCreatedAssetId] = useState('');
  const [uploadedVideoKey, setUploadedVideoKey] = useState('');
  const [createdPawn, setCreatedPawn] = useState<PawnTransaction | null>(null);
  const [videoAttached, setVideoAttached] = useState(false);

  const category = categories.find((c) => c.id === categoryId);
  const isVehicle = isVehicleCat(category?.name);
  const isGold = isGoldCat(category?.name);
  const selectedCustomer = customers.find((c) => c.id === customerId);

  const setupChecklist = (cat?: AssetCategory) => {
    if (!cat) return;
    if (cat.checklists && cat.checklists.length > 0) {
      setInspections(cat.checklists.map((c) => ({ item_name: c.item_name, status: 'GOOD', notes: '' })));
    } else {
      setInspections(getCategoryPreset(cat.name));
    }
  };

  useEffect(() => {
    assetApi.getCategories().then((res) => {
      setCategories(res);
      if (res.length > 0 && !categoryId) {
        setCategoryId(res[0].id);
        setupChecklist(res[0]);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isOpen) settingsApi.get().then((st) => st?.ltv_percent && setLtv(st.ltv_percent)).catch(() => {});
  }, [isOpen]);

  const roundDown10k = (v: number) => Math.floor(v / 10000) * 10000;
  const maxLoan = roundDown10k((appraiserPrice * ltv) / 100);

  // Pokok otomatis = plafon, selama petugas belum mengubahnya manual
  useEffect(() => {
    if (!principalManual) applyPrincipal(maxLoan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxLoan, principalManual]);

  const applyCondition = (adj: number) => {
    setConditionAdj(adj);
    if (marketRef > 0) setAppraiserPrice(roundDown10k(marketRef * (1 + adj / 100)));
  };

  const resetAll = () => {
    setStep(1);
    setCustMode('existing');
    setCustomerId('');
    setNik(''); setFullName(''); setGender('MALE'); setPhone(''); setOccupation(''); setAddress('');
    setKtpFile(null); setFormPhotoFile(null);
    setBrand(''); setModel(''); setVariant(''); setSerial(''); setPlate(''); setYear(new Date().getFullYear());
    setAssetPhotos([]); setVideoFile(null); setAppliedEstimate('');
    setMarketRef(0); setConditionAdj(0); setAppraiserPrice(0); setAppraiserNotes(''); setPrincipalManual(false);
    setPrincipal(0); setAdminPercent(10); setAdminFee(0); setTenorDays(10);
    setCreatedCustomerId(''); setCreatedAssetId(''); setUploadedVideoKey('');
    setCreatedPawn(null); setVideoAttached(false); setProgress('');
    if (categories[0]) {
      setCategoryId(categories[0].id);
      setupChecklist(categories[0]);
    }
  };


  // Cek NIK dobel saat daftar nasabah baru (logika bersama dengan Registrasi Nasabah)
  const nikMatch = useNikDuplicate(nik, custMode === 'new');

  const applyCustomerPatch = (p: Partial<NewCustomerData>) => {
    if (p.nik !== undefined) setNik(p.nik);
    if (p.fullName !== undefined) setFullName(p.fullName);
    if (p.gender !== undefined) setGender(p.gender);
    if (p.phone !== undefined) setPhone(p.phone);
    if (p.occupation !== undefined) setOccupation(p.occupation);
    if (p.address !== undefined) setAddress(p.address);
    if (p.ktpFile !== undefined) setKtpFile(p.ktpFile);
    if (p.formPhotoFile !== undefined) setFormPhotoFile(p.formPhotoFile);
  };

  const applyPrincipal = (val: number) => {
    setPrincipal(val);
    setAdminFee(Math.round(val * (adminPercent / 100)));
  };

  const suggestions = useMemo(
    () => (brand || model ? lookupInstantEstimation(`${brand} ${model}`, toCatalogCategory(category?.name)) : []),
    [brand, model, category?.name]
  );

  const applySuggestion = (item: any) => {
    const price = item.fbMarketplaceRange?.avgPrice || item.marketPrice;
    setMarketRef(price);
    setAppraiserPrice(roundDown10k(price * (1 + conditionAdj / 100)));
    setAppliedEstimate(`Referensi ${item.brand} ${item.model}: ${formatIDR(price)} (perkiraan katalog, cek ulang)`);
  };

  // ---- Validasi tiap langkah
  const step1Error =
    custMode === 'existing'
      ? (!customerId && 'Pilih nasabah terlebih dahulu.') ||
        (selectedCustomer?.risk_status === 'BLACKLIST' &&
          `${selectedCustomer.full_name} berstatus BLACKLIST dan tidak bisa mengajukan gadai baru.`)
      : (!/^\d{16}$/.test(nik) && 'NIK harus 16 digit angka.') ||
        (nikMatch && `NIK sudah terdaftar atas nama ${nikMatch.full_name}. Gunakan nasabah tersebut.`) ||
        (!fullName.trim() && 'Nama lengkap wajib diisi.') ||
        (!phone.trim() && 'Nomor HP wajib diisi.');
  const step2Error =
    (!categoryId && 'Pilih kategori barang.') ||
    (!brand.trim() && 'Merk barang wajib diisi.') ||
    (!model.trim() && 'Model barang wajib diisi.') ||
    (isVehicle && !plate.trim() && 'Nomor plat kendaraan wajib diisi.');
  const step3Error =
    (!(appraiserPrice > 0) && 'Harga taksiran penaksir wajib diisi.') ||
    (!(principal > 0) && 'Nominal pokok pinjaman wajib diisi.') ||
    (principal > maxLoan && `Pokok melebihi plafon ${formatIDR(maxLoan)} (taksiran × LTV ${ltv}%).`) ||
    (adminFee >= principal && 'Biaya admin tidak boleh ≥ pokok.');

  const canGoTo = (target: Step) => (target <= 1 ? true : target === 2 ? !step1Error : !step1Error && !step2Error);

  const uploadFile = async (file: File, folder: string) => {
    const presigned = await storageApi.getPresignedUpload(file.name, file.type, folder);
    await storageApi.uploadToPresignedUrl(presigned.upload_url, file);
    return presigned.object_key;
  };

  const handleSubmit = async () => {
    if (step1Error || step2Error || step3Error) return;
    setSubmitting(true);
    try {
      // 1) Nasabah
      let custId = custMode === 'existing' ? customerId : createdCustomerId;
      if (!custId) {
        setProgress('Mengunggah dokumen nasabah...');
        const docs: { type: string; key: string }[] = [];
        if (ktpFile) docs.push({ type: 'KTP', key: await uploadFile(ktpFile, 'ktp') });
        if (formPhotoFile) docs.push({ type: 'SELFIE_WITH_FORM', key: await uploadFile(formPhotoFile, 'documents') });
        setProgress('Menyimpan nasabah...');
        const cust = await customerApi.create({ nik, full_name: fullName, gender, phone, whatsapp: phone, occupation, address });
        for (const d of docs) await customerApi.addDocument(cust.id, d.type, d.key);
        custId = cust.id;
        setCreatedCustomerId(cust.id);
        onCustomerCreated(cust);
      }

      // 2) Barang (+ foto). Video merupakan media transaksi dan dilampirkan
      // setelah transaksi dibuat agar backend dapat meneruskannya ke Telegram.
      let assetId = createdAssetId;
      if (!assetId) {
        setProgress('Mengunggah foto barang...');
        const photos: { object_key: string; image_type: string; is_primary: boolean }[] = [];
        for (let i = 0; i < assetPhotos.length; i++) {
          photos.push({
            object_key: await uploadFile(assetPhotos[i], 'asset-photos'),
            image_type: i === 0 ? 'FRONT' : i === 1 ? 'BACK' : 'OTHER',
            is_primary: i === 0,
          });
        }
        const worst = inspections.reduce((w, it) => (SEVERITY[it.status] > SEVERITY[w] ? it.status : w), 'GOOD' as string);
        let cleanModel = model.trim();
        if (cleanModel.toLowerCase().startsWith(brand.trim().toLowerCase() + ' ')) cleanModel = cleanModel.slice(brand.trim().length).trim();

        setProgress('Menyimpan data barang...');
        const asset = await assetApi.create({
          category_id: categoryId,
          brand: brand.trim(),
          model: cleanModel,
          variant,
          serial_number: !isVehicle ? serial.trim() : undefined,
          license_plate: isVehicle ? plate.toUpperCase().trim() : undefined,
          year: Number(year) || undefined,
          physical_condition: worst,
          functional_condition: worst,
          inspections,
          photos,
        });
        assetId = asset.id;
        setCreatedAssetId(asset.id);
      }

      let videoKey = uploadedVideoKey;
      if (videoFile && !videoKey) {
        setProgress('Mengunggah video transaksi...');
        videoKey = await uploadFile(videoFile, 'pawn-media');
        setUploadedVideoKey(videoKey);
      }

      // 3) Transaksi gadai (backend membuat penilaian dari barang ini)
      let pawn = createdPawn;
      if (!pawn) {
        setProgress('Membuat transaksi gadai...');
        pawn = await pawnApi.create({
          customer_id: custId,
          asset_id: assetId,
          appraiser_price: appraiserPrice,
          market_reference: marketRef || undefined,
          condition_adjustment_percent: conditionAdj,
          appraiser_notes: appraiserNotes,
          principal_amount: principal,
          interest_rate: 0, // skema klien: tidak ada bunga, biaya per periode = admin 10%
          interest_amount: 0,
          administration_fee: adminFee,
          tenor_days: tenorDays || 10,
        });
        setCreatedPawn(pawn);
      }

      // Menyimpan transaksi sebelum media aman untuk retry: bila lampiran gagal,
      // klik Simpan lagi tidak akan membuat transaksi gadai duplikat.
      if (videoKey && !videoAttached) {
        setProgress('Melampirkan video ke transaksi...');
        await pawnApi.addMedia(pawn.id, 'VIDEO', videoKey);
        setVideoAttached(true);
      }

      const name = custMode === 'existing' ? selectedCustomer?.full_name : fullName;
      onCreated(pawn, `${brand} ${model} atas nama ${name || '-'} sebesar ${formatIDR(principal)}`);
      resetAll();
    } catch (err: any) {
      onError(err.response?.data?.message || err.message);
    } finally {
      setSubmitting(false);
      setProgress('');
    }
  };

  const steps: { n: Step; label: string; icon: typeof Users }[] = [
    { n: 1, label: 'Nasabah', icon: Users },
    { n: 2, label: 'Barang', icon: Package },
    { n: 3, label: 'Taksiran & Pinjaman', icon: Wallet },
  ];
  const currentError = step === 1 ? step1Error : step === 2 ? step2Error : step3Error;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Gadai Baru" maxWidth="4xl">
      <div className="space-y-5 text-xs text-slate-800">
        {/* Indikator langkah */}
        <div className="flex items-center gap-2">
          {steps.map((s, i) => {
            const done = step > s.n;
            const active = step === s.n;
            const Icon = s.icon;
            return (
              <React.Fragment key={s.n}>
                <button
                  type="button"
                  disabled={!canGoTo(s.n) || submitting}
                  onClick={() => setStep(s.n)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 font-semibold transition-colors disabled:cursor-not-allowed ${
                    active ? 'bg-emerald-600 text-white' : done ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${active ? 'bg-white/25' : done ? 'bg-emerald-600 text-white' : 'bg-white'}`}>
                    {done ? <Check className="h-3 w-3" /> : s.n}
                  </span>
                  <Icon className="h-3.5 w-3.5 hidden sm:block" />
                  <span>{s.label}</span>
                </button>
                {i < steps.length - 1 && <div className={`h-px flex-1 ${step > s.n ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
              </React.Fragment>
            );
          })}
        </div>

        {/* ============ LANGKAH 1: NASABAH ============ */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                {(['existing', 'new'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={!!createdCustomerId}
                    onClick={() => setCustMode(m)}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                      custMode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {m === 'existing' ? <Users className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                    {m === 'existing' ? 'Nasabah Terdaftar' : 'Nasabah Baru'}
                  </button>
                ))}
              </div>

            </div>

            {createdCustomerId && (
              <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-800">
                Nasabah <strong>{fullName}</strong> sudah tersimpan. Lanjutkan ke langkah berikutnya.
              </p>
            )}

            {custMode === 'existing' ? (
              <div className="space-y-1">
                <label className={labelCls}>Cari Nasabah</label>
                <CustomerSearchSelect customers={customers} value={customerId} onChange={setCustomerId} />
                {selectedCustomer?.risk_status === 'BLACKLIST' && (
                  <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-rose-800">
                    <strong>BLACKLIST — diblokir dari gadai baru.</strong> {selectedCustomer.risk_note && `Alasan: ${selectedCustomer.risk_note}`}
                  </p>
                )}
                {selectedCustomer?.risk_status === 'PERINGATAN' && (
                  <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-800">
                    <strong>Perhatian: nasabah berstatus PERINGATAN.</strong> {selectedCustomer.risk_note && `Alasan: ${selectedCustomer.risk_note}. `}Transaksi tetap bisa dilanjutkan.
                  </p>
                )}
                <p className="text-[11px] text-slate-500">
                  Belum terdaftar? Pilih <strong>Nasabah Baru</strong> di atas, tidak perlu pindah menu.
                </p>
              </div>
            ) : (
              <NewCustomerFields
                value={{ nik, fullName, gender, phone, occupation, address, ktpFile, formPhotoFile }}
                onChange={applyCustomerPatch}
                disabled={!!createdCustomerId}
                nikMatch={nikMatch}
                onUseExisting={(c) => { setCustMode('existing'); setCustomerId(c.id); }}
              />
            )}
          </div>
        )}

        {/* ============ LANGKAH 2: BARANG ============ */}
        {step === 2 && (
          <div className="space-y-4">
            {createdAssetId && (
              <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-800">
                Data barang sudah tersimpan. Perubahan di langkah ini tidak akan dikirim ulang.
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className={labelCls}>Kategori</label>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setupChecklist(categories.find((c) => c.id === e.target.value));
                  }}
                  className={`${inputCls} cursor-pointer`}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className={labelCls}>Merk</label>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Honda, Apple, Antam..." className={inputCls} />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>Model</label>
                <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Vario 160, iPhone 13..." className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className={labelCls}>{isGold ? 'Kadar / Berat' : isVehicle ? 'CC / Tipe' : 'Varian / Kapasitas'}</label>
                <input value={variant} onChange={(e) => setVariant(e.target.value)}
                  placeholder={isGold ? '24 Karat / 10 Gram' : isVehicle ? '150cc / CBS' : '256GB / 8GB RAM'} className={inputCls} />
              </div>
              {isVehicle ? (
                <div className="space-y-1">
                  <label className={`${labelCls} flex items-center gap-1`}><Car className="h-3.5 w-3.5 text-rose-600" /> Nomor Plat</label>
                  <input value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="BA 1234 XY"
                    className={`${inputCls} font-mono font-bold tracking-wider uppercase`} />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className={labelCls}>{isGold ? 'No. Seri Sertifikat' : 'Serial Number / IMEI'}</label>
                  <input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder={isGold ? 'Sertifikat Antam / UBS' : '35xxxxxxxxxxxxx'} className={inputCls} />
                </div>
              )}
              <div className="space-y-1">
                <label className={labelCls}>{isVehicle ? 'Tahun Pembuatan' : 'Tahun Pembelian'}</label>
                <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className={inputCls} />
              </div>
            </div>

            <DynamicChecklist items={inspections} onChange={setInspections} categoryName={category?.name} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <UploadTile icon={Camera} title="Foto Barang" hint="Bisa pilih beberapa (depan, belakang, kerusakan)"
                accept="image/jpeg,image/png,image/webp" multiple camera="photo" facing="environment" files={assetPhotos} onChange={setAssetPhotos} />
              <UploadTile icon={Video} title="Video Pernyataan / Fisik Barang" accept="video/mp4,video/quicktime,video/webm,video/3gpp" camera="video" facing="user"
                files={videoFile ? [videoFile] : []} onChange={(f) => setVideoFile(f[0] || null)} />
            </div>
          </div>
        )}

        {/* ============ LANGKAH 3: TAKSIRAN & PINJAMAN ============ */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nasabah</span>
                <p className="font-semibold text-slate-900">{custMode === 'existing' ? selectedCustomer?.full_name : fullName}</p>
                <p className="text-[11px] text-slate-500 font-mono">
                  NIK {custMode === 'existing' ? selectedCustomer?.nik : nik} · {custMode === 'existing' ? selectedCustomer?.phone : phone}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Barang</span>
                <p className="font-semibold text-slate-900">{brand} {model} {variant && <span className="font-normal text-slate-500">({variant})</span>}</p>
                <p className="text-[11px] text-slate-500">
                  {category?.name}{isVehicle && plate ? ` · ${plate}` : ''} · {assetPhotos.length} foto{videoFile ? ' · 1 video' : ''}
                </p>
              </div>
            </div>

            {/* ---- Taksiran Penaksir (dibantu marketplace) ---- */}
            <div className="rounded-xl border border-slate-200 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">Taksiran Penaksir</span>
                <a href={getFacebookMarketplaceUrl(brand, model)} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100">
                  Cek harga {brand} {model} di Facebook Marketplace <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {suggestions.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-500">Perkiraan dari katalog internal (klik untuk dipakai sebagai referensi, selalu cek ulang):</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {suggestions.slice(0, 3).map((item: any, idx: number) => (
                      <button key={idx} type="button" onClick={() => applySuggestion(item)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-emerald-400 cursor-pointer">
                        <span className="block font-semibold text-slate-900 truncate">{item.brand} {item.model}</span>
                        <span className="block text-[11px] text-slate-500">± {formatIDR(item.fbMarketplaceRange?.avgPrice || item.marketPrice)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {appliedEstimate && <p className="text-[11px] text-emerald-700">✓ {appliedEstimate}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className={labelCls}>Referensi Harga Pasar (Rp)</label>
                  <input type="number" value={marketRef || ''} placeholder="Harga bekas di marketplace"
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMarketRef(v);
                      setAppraiserPrice(roundDown10k(v * (1 + conditionAdj / 100)));
                    }}
                    className={`${inputCls} font-mono`} />
                  <span className="text-[11px] text-slate-500">{marketRef ? formatIDR(marketRef) : 'Opsional, sebagai acuan'}</span>
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>Penyesuaian Kondisi</label>
                  <div className="grid grid-cols-6 gap-1">
                    {[0, -5, -10, -15, -20, -30].map((a) => (
                      <button key={a} type="button" onClick={() => applyCondition(a)}
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                          conditionAdj === a ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}>
                        {a}%
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-500">Potong dari referensi sesuai kondisi barang</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className={labelCls}>Harga Taksiran Final (Rp) <span className="text-rose-600">*</span></label>
                  <input type="number" value={appraiserPrice || ''} placeholder="Diputuskan penaksir"
                    onChange={(e) => setAppraiserPrice(Number(e.target.value))}
                    className={`${inputCls} font-mono font-bold text-slate-900`} />
                  <span className="text-[11px] text-slate-500">{formatIDR(appraiserPrice)}</span>
                </div>
                <div className="space-y-1">
                  <label className={labelCls}>Catatan Penaksir</label>
                  <input value={appraiserNotes} onChange={(e) => setAppraiserNotes(e.target.value)}
                    placeholder="mis. layar baret halus, fullset" className={inputCls} />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                <span className="text-slate-600">Plafon pinjaman = taksiran × LTV <strong>{ltv}%</strong></span>
                <span className="font-mono font-bold text-slate-900">{formatIDR(maxLoan)}</span>
              </div>
            </div>

            {/* ---- Pinjaman & biaya (aturan klien: 10% per 10 hari) ---- */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className={labelCls}>Pokok Pinjaman (Rp)</label>
                <input type="number" value={principal || ''}
                  onChange={(e) => { setPrincipalManual(true); applyPrincipal(Number(e.target.value)); }}
                  placeholder="0" className={`${inputCls} font-mono font-bold ${principal > maxLoan ? 'text-rose-700 border-rose-300' : 'text-emerald-800'}`} />
                <span className="text-[11px] text-slate-500">
                  {formatIDR(principal)} · maks {formatIDR(maxLoan)}
                  {principalManual && principal !== maxLoan && (
                    <button type="button" onClick={() => setPrincipalManual(false)} className="ml-1 font-semibold text-emerald-700 hover:underline cursor-pointer">
                      pakai plafon
                    </button>
                  )}
                </span>
              </div>
              <div className="space-y-1">
                <label className={labelCls}>Jatuh Tempo (hari)</label>
                <div className="flex items-center gap-2">
                  <input type="number" value={tenorDays} onChange={(e) => setTenorDays(Number(e.target.value))} className={`${inputCls} w-24 text-center font-bold`} />
                  <span className="text-[11px] text-slate-500">Siklus standar 10 hari dari tanggal akad</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className={labelCls}>Biaya Admin (%)</label>
                <input type="number" step="0.5" value={adminPercent}
                  onChange={(e) => { const p = Number(e.target.value); setAdminPercent(p); setAdminFee(Math.round(principal * (p / 100))); }}
                  className={inputCls} />
              </div>
              <div className="space-y-1">
                <label className={labelCls}>Biaya Admin (Rp)</label>
                <input type="number" value={adminFee}
                  onChange={(e) => { const v = Number(e.target.value); setAdminFee(v); if (principal > 0) setAdminPercent(Number(((v / principal) * 100).toFixed(1))); }}
                  className={`${inputCls} font-mono`} />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Biaya admin di atas berlaku untuk <strong>10 hari pertama</strong> (dipotong saat pencairan). Tiap perpanjangan +10 hari dikenakan biaya admin yang sama
              (<strong className="text-slate-700">{formatIDR(adminFee)}</strong>), maksimal 3x perpanjangan.
            </p>

            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <div>
                <span className="block text-[10px] font-bold uppercase text-slate-600">Total Pencairan Bersih</span>
                <span className="font-mono text-base font-black text-emerald-800">{formatIDR(principal - adminFee)}</span>
              </div>
              <div className="text-right text-[11px] text-slate-500">
                <span className="block">Pokok: {formatIDR(principal)}</span>
                <span className="block">Admin: -{formatIDR(adminFee)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Navigasi */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span className="text-[11px] text-amber-700 font-medium min-h-[1em]">{submitting ? progress : currentError || ''}</span>
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button type="button" disabled={submitting} onClick={() => setStep((step - 1) as Step)}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-4 py-2 font-medium text-slate-600 hover:bg-slate-200 cursor-pointer">
                <ChevronLeft className="h-3.5 w-3.5" /> Kembali
              </button>
            ) : (
              <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-4 py-2 font-medium text-slate-600 hover:bg-slate-200 cursor-pointer">
                Batal
              </button>
            )}
            {step < 3 ? (
              <button type="button" disabled={!!currentError} onClick={() => setStep((step + 1) as Step)}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
                Lanjut <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button type="button" disabled={!!currentError || submitting} onClick={handleSubmit}
                className="rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
                {submitting ? 'Memproses...' : 'Submit Pengajuan Gadai'}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
