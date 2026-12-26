/**
 * Cetak satu elemen (nota) lewat iframe tersembunyi, supaya modal/backdrop tidak ikut tercetak.
 * Browser akan menampilkan dialog print; kasir cukup tekan Enter / Print.
 */
export const printElementById = (targetId: string, title: string, thermal: boolean) => {
  const element = document.getElementById(targetId);
  if (!element) {
    window.print();
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    window.print();
    return;
  }

  let stylesHtml = '';
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    stylesHtml += node.outerHTML;
  });

  doc.open();
  doc.write(`<!DOCTYPE html>
<html>
  <head>
    <title>${title}</title>
    ${stylesHtml}
    <style>
      @page { size: ${thermal ? '80mm auto' : 'auto'}; margin: ${thermal ? '0mm' : '6mm'}; }
      /* Iframe ini hanya berisi nota: batalkan aturan global "body * { visibility: hidden }"
         dari index.css, supaya nota apa pun (termasuk yang baru) tidak tercetak kosong. */
      body, body * { visibility: visible !important; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box !important; }
      html, body {
        margin: 0 !important;
        padding: ${thermal ? '2mm 3mm' : '8px'} !important;
        background: #ffffff !important;
        color: #000000 !important;
        width: ${thermal ? '76mm' : '100%'} !important;
        max-width: ${thermal ? '76mm' : '100%'} !important;
        min-height: 0 !important;
        overflow: visible !important;
      }
      #${targetId} {
        position: static !important; width: ${thermal ? '70mm' : '100%'} !important; max-width: 100% !important; margin: 0 auto !important;
        box-shadow: none !important; border-color: #000000 !important; display: block !important; visibility: visible !important;
      }
    </style>
  </head>
  <body><div id="${targetId}"${thermal ? ' class="thermal"' : ''}>${element.innerHTML}</div></body>
</html>`);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
    }, 2000);
  }, 300);
};
