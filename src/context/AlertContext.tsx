import React, { createContext, useContext, useState, useEffect } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';

export type AlertType = 'success' | 'error' | 'warning' | 'info';

interface AlertOptions {
  type?: AlertType;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

interface AlertState extends AlertOptions {
  isOpen: boolean;
  type: AlertType;
  title: string;
}

interface AlertContextType {
  showAlert: (options: AlertOptions) => void;
  showSuccess: (message: string, title?: string) => void;
  showError: (message: string, title?: string) => void;
  showWarning: (message: string, title?: string) => void;
  showConfirm: (options: { title: string; message: string; onConfirm: () => void; confirmText?: string; cancelText?: string }) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [alert, setAlert] = useState<AlertState>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  const showAlert = ({
    type = 'info',
    title,
    message,
    confirmText,
    cancelText,
    onConfirm,
    onCancel,
  }: AlertOptions) => {
    const defaultTitles: Record<AlertType, string> = {
      success: 'Transaksi / Proses Berhasil',
      error: 'Terjadi Kendala Sistem',
      warning: 'Perhatian & Konfirmasi',
      info: 'Informasi Penting',
    };

    setAlert({
      isOpen: true,
      type,
      title: title || defaultTitles[type],
      message,
      confirmText,
      cancelText,
      onConfirm,
      onCancel,
    });
  };

  const showSuccess = (message: string, title?: string) => showAlert({ type: 'success', title, message });
  const showError = (message: string, title?: string) => showAlert({ type: 'error', title, message });
  const showWarning = (message: string, title?: string) => showAlert({ type: 'warning', title, message });
  const showConfirm = ({
    title,
    message,
    onConfirm,
    confirmText = 'Ya, Lanjutkan',
    cancelText = 'Batal',
  }: {
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
  }) =>
    showAlert({
      type: 'warning',
      title,
      message,
      confirmText,
      cancelText,
      onConfirm,
    });

  const hideAlert = () => {
    setAlert((prev) => ({ ...prev, isOpen: false }));
  };

  // Intercept default browser window.alert calls globally to present rich modals!
  useEffect(() => {
    const originalAlert = window.alert;
    window.alert = (msg: string) => {
      showError(msg, 'Notifikasi Sistem');
    };
    return () => {
      window.alert = originalAlert;
    };
  }, []);

  const alertConfig = {
    success: { icon: CheckCircle2, iconColor: 'text-green-600' },
    error: { icon: XCircle, iconColor: 'text-red-600' },
    warning: { icon: AlertTriangle, iconColor: 'text-amber-600' },
    info: { icon: Info, iconColor: 'text-blue-600' },
  };

  const config = alertConfig[alert.type];
  const Icon = config.icon;

  return (
    <AlertContext.Provider value={{ showAlert, showSuccess, showError, showWarning, showConfirm, hideAlert }}>
      {children}

      {alert.isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl" role="alertdialog" aria-modal="true" aria-labelledby="alert-title">
            <div className="flex items-start gap-3">
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${config.iconColor}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h3 id="alert-title" className="text-[15px] font-semibold text-slate-900">{alert.title}</h3>
                <p className="mt-1.5 max-h-60 overflow-y-auto whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{alert.message}</p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              {alert.cancelText && (
                <button
                  type="button"
                  onClick={() => {
                    if (alert.onCancel) alert.onCancel();
                    hideAlert();
                  }}
                  className="btn btn-secondary"
                >
                  {alert.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => {
                  if (alert.onConfirm) alert.onConfirm();
                  hideAlert();
                }}
                className="btn btn-primary"
              >
                {alert.confirmText || 'Tutup'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AlertContext.Provider>
  );
};

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
};
