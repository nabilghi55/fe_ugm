import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

/**
 * Bagian struk thermal 80 mm (203 dpi).
 * Printer thermal hanya bisa hitam atau putih: warna abu-abu dicetak sebagai titik-titik putus,
 * jadi semua teks di struk harus hitam pekat dan cukup tebal. Gayanya ada di `.thermal` (index.css).
 */
export const ThermalPaper: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <div className="flex justify-center overflow-x-auto rounded-lg bg-slate-100 p-4">
    <div className="w-[76mm] shrink-0 bg-white px-[3mm] py-[4mm] shadow">
      <div id={id} className="thermal">
        {children}
      </div>
    </div>
  </div>
);

export const TRow: React.FC<{ label: string; value: React.ReactNode; bold?: boolean; big?: boolean }> = ({ label, value, bold, big }) => (
  <div className={`thermal-row ${bold ? 'thermal-bold' : ''} ${big ? 'thermal-big' : ''}`}>
    <span>{label}</span>
    <span>{value}</span>
  </div>
);

export const TLine: React.FC = () => <div className="thermal-line" />;

export const TQr: React.FC<{ value: string }> = ({ value }) => (
  <div className="thermal-center">
    {/* 118 px = 25 modul x 10 titik printer, supaya kotak QR jatuh pas di titik printer */}
    <QRCodeSVG value={value} size={118} level="M" shapeRendering="crispEdges" style={{ display: 'block', margin: '6px auto 4px' }} />
    <p className="thermal-bold">{value}</p>
    <p>Scan untuk membuka transaksi</p>
  </div>
);

export const TSign: React.FC<{ left: string; right: string }> = ({ left, right }) => (
  <div className="thermal-sign">
    <div>
      <p>Nasabah</p>
      <p>{left}</p>
    </div>
    <div>
      <p>Kasir</p>
      <p>{right}</p>
    </div>
  </div>
);
