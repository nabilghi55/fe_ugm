import axios from 'axios';
import api, { resolveApiUrl } from './api';
import {
  APIResponse,
  PaginatedData,
  User,
  Customer,
  Asset,
  AssetCategory,
  MarketPriceResult,
  Appraisal,
  PawnTransaction,
  PaymentCalculation,
  Inventory,
  DashboardSummary,
  AuditLog,
  PawnMedia,
  PawnMediaType,
} from '../types';

export const authApi = {
  login: async (username: string, password: string) => {
    const res = await api.post<APIResponse<any>>('/auth/login', { username, password });
    return res.data;
  },
  changePassword: async (oldPassword: string, newPassword: string) => {
    const res = await api.post<APIResponse<null>>('/auth/change-password', { old_password: oldPassword, new_password: newPassword });
    return res.data;
  },
};

export const storageApi = {
  getPresignedUpload: async (fileName: string, contentType: string, folder = 'documents') => {
    const res = await api.post<APIResponse<{ upload_url: string; object_key: string }>>('/storage/presigned-upload', {
      file_name: fileName,
      content_type: contentType,
      folder,
    });
    return res.data.data;
  },
  uploadToPresignedUrl: async (uploadUrl: string, file: File) => {
    try {
      await axios.put(resolveApiUrl(uploadUrl), file, {
        headers: { 'Content-Type': file.type },
      });
    } catch (e) {
      // Jangan ditelan diam-diam: kalau upload gagal, data dokumen tidak boleh tercatat.
      console.error('Storage upload failed:', e);
      throw new Error(`Upload file "${file.name}" gagal. Periksa koneksi atau server penyimpanan lalu coba lagi.`);
    }
  },
};

export const customerApi = {
  list: async (search = '', page = 1, limit = 20) => {
    const res = await api.get<APIResponse<PaginatedData<Customer>>>(`/customers?search=${search}&page=${page}&limit=${limit}`);
    return res.data.data;
  },
  updateRisk: async (id: string, status: 'LANCAR' | 'PERINGATAN' | 'BLACKLIST', note: string) => {
    const res = await api.put<APIResponse<Customer>>(`/customers/${id}/risk-status`, { status, note });
    return res.data.data;
  },
  get: async (id: string) => {
    const res = await api.get<APIResponse<Customer>>(`/customers/${id}`);
    return res.data.data;
  },
  create: async (data: any) => {
    const res = await api.post<APIResponse<Customer>>('/customers', data);
    return res.data.data;
  },
  addDocument: async (customerId: string, documentType: string, objectKey: string) => {
    const res = await api.post<APIResponse<any>>(`/customers/${customerId}/documents`, {
      document_type: documentType,
      object_key: objectKey,
    });
    return res.data.data;
  },
  verifyOCR: async (docId: string, payload: any) => {
    const res = await api.post<APIResponse<any>>(`/customers/documents/${docId}/verify-ocr`, payload);
    return res.data.data;
  },
};

export const assetApi = {
  list: async (categoryId = '', page = 1, limit = 20) => {
    const res = await api.get<APIResponse<PaginatedData<Asset>>>(`/assets?category_id=${categoryId}&page=${page}&limit=${limit}`);
    return res.data.data;
  },
  getCategories: async () => {
    const res = await api.get<APIResponse<AssetCategory[]>>('/assets/categories');
    return res.data.data;
  },
  get: async (id: string) => {
    const res = await api.get<APIResponse<Asset>>(`/assets/${id}`);
    return res.data.data;
  },
  create: async (data: any) => {
    const res = await api.post<APIResponse<Asset>>('/assets', data);
    return res.data.data;
  },
};



export const pawnApi = {
  list: async (status = '', search = '', page = 1, limit = 20) => {
    const res = await api.get<APIResponse<PaginatedData<PawnTransaction>>>(`/pawn-transactions?status=${status}&search=${search}&page=${page}&limit=${limit}`);
    return res.data.data;
  },
  get: async (id: string) => {
    const res = await api.get<APIResponse<PawnTransaction>>(`/pawn-transactions/${id}`);
    return res.data.data;
  },
  create: async (data: any) => {
    const res = await api.post<APIResponse<PawnTransaction>>('/pawn-transactions', data);
    return res.data.data;
  },
  approve: async (id: string, action: 'APPROVE' | 'REJECT', notes = '') => {
    const res = await api.post<APIResponse<PawnTransaction>>(`/pawn-transactions/${id}/approve`, { action, notes });
    return res.data.data;
  },
  disburse: async (id: string, method: string, bankName = '', accountNumber = '', referenceNumber = '') => {
    const res = await api.post<APIResponse<PawnTransaction>>(`/pawn-transactions/${id}/disburse`, {
      method,
      bank_name: bankName,
      account_number: accountNumber,
      reference_number: referenceNumber,
    });
    return res.data.data;
  },
  getPaymentCalc: async (id: string) => {
    const res = await api.get<APIResponse<PaymentCalculation>>(`/pawn-transactions/${id}/payment-calc`);
    return res.data.data;
  },
  processPayment: async (id: string, paymentType: string, amount: number, paymentMethod: string, referenceNumber = '') => {
    const res = await api.post<APIResponse<any>>(`/pawn-transactions/${id}/payments`, {
      payment_type: paymentType,
      amount,
      payment_method: paymentMethod,
      reference_number: referenceNumber,
    });
    return res.data.data;
  },
  // Tandai / batalkan status Siap Lelang (hanya jika sudah lewat batas terakhir perpanjangan)
  auction: async (id: string, action: 'MARK' | 'UNMARK', note = '') => {
    const res = await api.post<APIResponse<PawnTransaction>>(`/pawn-transactions/${id}/auction`, { action, note });
    return res.data.data;
  },
  // Catat bahwa nota SBG (tanpa paymentId) atau bukti bayar (dengan paymentId) sudah dicetak
  markPrinted: async (id: string, paymentId?: string) => {
    const res = await api.post<APIResponse<null>>(`/pawn-transactions/${id}/mark-printed`, paymentId ? { payment_id: paymentId } : {});
    return res.data;
  },
  addMedia: async (id: string, mediaType: PawnMediaType, objectKey: string) => {
    const res = await api.post<APIResponse<PawnMedia>>(`/pawn-transactions/${id}/media`, {
      media_type: mediaType,
      object_key: objectKey,
    });
    return res.data.data;
  },
  releaseAsset: async (id: string, sbgCode: string, receiverName: string, receiverIDNumber: string, proofKey = '', notes = '') => {
    const res = await api.post<APIResponse<any>>(`/pawn-transactions/${id}/release`, {
      sbg_code: sbgCode,
      receiver_name: receiverName,
      receiver_id_number: receiverIDNumber,
      proof_object_key: proofKey,
      notes,
    });
    return res.data.data;
  },
};

export const inventoryApi = {
  list: async (page = 1, limit = 20) => {
    const res = await api.get<APIResponse<PaginatedData<Inventory>>>(`/inventory?page=${page}&limit=${limit}`);
    return res.data.data;
  },
  getByQR: async (qr: string) => {
    const res = await api.get<APIResponse<Inventory>>(`/inventory/qr/${encodeURIComponent(qr)}`);
    return res.data.data;
  },
};

export const dashboardApi = {
  getSummary: async () => {
    const res = await api.get<APIResponse<DashboardSummary>>('/dashboard/summary');
    return res.data.data;
  },
};

export const auditLogApi = {
  list: async (entity = '', action = '', page = 1, limit = 20) => {
    const res = await api.get<APIResponse<PaginatedData<AuditLog>>>(`/audit-logs?entity=${entity}&action=${action}&page=${page}&limit=${limit}`);
    return res.data.data;
  },
};

export const settingsApi = {
  get: async () => {
    const res = await api.get<APIResponse<{ ltv_percent: number; grace_days: number }>>('/settings');
    return res.data.data;
  },
  updateGrace: async (graceDays: number) => {
    const res = await api.put<APIResponse<{ ltv_percent: number; grace_days: number }>>('/settings/grace', { grace_days: graceDays });
    return res.data.data;
  },
  updateLtv: async (ltvPercent: number) => {
    const res = await api.put<APIResponse<{ ltv_percent: number }>>('/settings/ltv', { ltv_percent: ltvPercent });
    return res.data.data;
  },
};

// ---------- Admin & laporan (data asli) ----------
export interface BranchSummary {
  id: string; code: string; name: string; address: string; phone: string; is_active: boolean;
  staff_count: number; active_loans: number; outstanding: number; items_stored: number;
}
export interface PaymentRow {
  id: string; payment_number: string; payment_type: string; principal_paid: number; interest_paid: number; admin_paid: number;
  storage_paid: number; penalty_paid: number; total_amount: number; payment_method: string; receipt_printed_at?: string | null;
  created_at: string; pawn_id: string; pawn_number: string; customer_name: string; extension_numbers: string;
}
export interface ReportSummary {
  period_income: { period: number; label: string; count: number; amount: number }[];
  from: string; to: string; total_disbursed: number; total_income: number; total_outstanding: number; total_items_stored: number;
  branches: { code: string; name: string; disbursed: number; admin_income: number; fee_income: number; total_income: number; outstanding: number; items_stored: number }[];
  daily: { day: string; disbursed: number; collected: number }[];
  categories: { category: string; count: number; principal: number }[];
}
export interface AppUser {
  id: string; username: string; email: string; full_name: string; role: string; is_active: boolean;
  branch_id?: string | null; branch?: { id: string; name: string; code: string } | null; last_login_at?: string | null;
}

export const userApi = {
  list: async () => (await api.get<APIResponse<AppUser[]>>('/users')).data.data,
  create: async (data: { username: string; full_name: string; email?: string; role: string; branch_id?: string | null; password: string }) =>
    (await api.post<APIResponse<AppUser>>('/users', data)).data.data,
  update: async (id: string, data: { full_name: string; role: string; branch_id?: string | null; is_active: boolean }) =>
    (await api.put<APIResponse<null>>(`/users/${id}`, data)).data,
  resetPassword: async (id: string, newPassword: string) =>
    (await api.post<APIResponse<null>>(`/users/${id}/reset-password`, { new_password: newPassword })).data,
};

export const branchApi = {
  list: async () => (await api.get<APIResponse<BranchSummary[]>>('/branches')).data.data,
};

export const paymentApi = {
  list: async (from = '', to = '', page = 1, limit = 100) =>
    (await api.get<APIResponse<PaginatedData<PaymentRow>>>(`/payments?from=${from}&to=${to}&page=${page}&limit=${limit}`)).data.data,
};

export const reportApi = {
  summary: async (from = '', to = '') => (await api.get<APIResponse<ReportSummary>>(`/reports/summary?from=${from}&to=${to}`)).data.data,
};
