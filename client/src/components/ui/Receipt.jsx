import { useState } from 'react'
import { Utils } from '../../store/store.js'

export const TRANSLATIONS = {
  en: {
    bill: 'TAX INVOICE',
    invoiceNo: 'Invoice No',
    date: 'Date',
    customer: 'Customer',
    walkIn: 'Walk-in Customer',
    item: 'Item',
    qty: 'Qty',
    rate: 'Rate',
    amount: 'Amount',
    subtotal: 'Subtotal',
    tax: 'Total Tax',
    cgst: 'CGST',
    sgst: 'SGST',
    discount: 'Discount',
    total: 'TOTAL',
    payment: 'Payment',
    thankyou: 'Thank you for shopping with us!',
    gst: 'GSTIN',
  },
  ta: {
    bill: 'வரி விலைப்பட்டியல்',
    invoiceNo: 'விலைப்பட்டியல் எண்',
    date: 'தேதி',
    customer: 'வாடிக்கையாளர்',
    walkIn: 'நேரடி வாடிக்கையாளர்',
    item: 'பொருள்',
    qty: 'அளவு',
    rate: 'விலை',
    amount: 'தொகை',
    subtotal: 'உப மொத்தம்',
    tax: 'மொத்த வரி',
    cgst: 'மத்திய வரி (CGST)',
    sgst: 'மாநில வரி (SGST)',
    discount: 'தள்ளுபடி',
    total: 'மொத்தம்',
    payment: 'கட்டணம்',
    thankyou: 'எங்களுடன் கொள்முதல் செய்ததற்கு நன்றி!',
    gst: 'ஜிஎஸ்டி எண்',
  }
}

export function printReceipt(inv, settings, lang = 'en') {
  if (!inv) return
  const s = settings || { storeName: 'AYYANAR METALS AND FURNITURES', storeAddress: '', storePhone: '', storeGST: '', currency: '₹' }
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en
  const isTamil = lang === 'ta'
  const fontLink = isTamil
    ? `<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil&display=swap" rel="stylesheet">`
    : ''
  const fontFamily = isTamil ? `'Noto Sans Tamil', sans-serif` : `'Segoe UI', Arial, sans-serif`
  const totalCgst = (inv.taxAmount || 0) / 2
  const totalSgst = (inv.taxAmount || 0) / 2

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">${fontLink}<style>
    @page { size: A4; margin: 18mm 20mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: ${fontFamily}; font-size: 13px; color: #111; background: #fff; line-height: 1.4; }
    .header { text-align: center; margin-bottom: 14px; }
    .header h1 { font-size: 20px; font-weight: 700; letter-spacing: 1px; margin-bottom: 4px; }
    .header p { font-size: 12px; color: #444; line-height: 1.5; }
    .bill-title { text-align: center; font-size: 15px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; border-top: 2px solid #111; border-bottom: 2px solid #111; padding: 6px 0; margin: 12px 0; }
    .meta { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 14px; }
    .meta div { line-height: 1.8; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    thead tr { background: #111; color: #fff; }
    thead th { padding: 7px 8px; font-size: 12px; text-align: left; }
    tbody tr:nth-child(even) { background: #f7f7f7; }
    tbody td { padding: 6px 8px; font-size: 12px; border-bottom: 1px solid #e0e0e0; }
    .right { text-align: right; }
    .center { text-align: center; }
    .summary { margin-left: auto; width: 280px; margin-top: 8px; }
    .summary-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; border-bottom: 1px dashed #ccc; }
    .summary-total { display: flex; justify-content: space-between; padding: 8px 0; font-size: 16px; font-weight: 800; border-top: 2px solid #111; margin-top: 4px; }
    .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #555; border-top: 1px dashed #aaa; padding-top: 12px; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style></head><body>
  <div class="header">
    <img src="/logo.jpg" alt="Logo" style="width: 70px; height: 70px; border-radius: 50%; object-fit: cover; margin-bottom: 8px; border: 1px solid #111;" /><br>
    <h1>${s.storeName}</h1>
    <p>${s.storeAddress || ''}<br>${s.storePhone || ''}${s.storeEmail ? ' | ' + s.storeEmail : ''}${s.storeGST ? '<br>' + t.gst + ': ' + s.storeGST : ''}</p>
  </div>
  <div class="bill-title">${t.bill}</div>
  <div class="meta">
    <div><strong>${t.invoiceNo}:</strong> ${inv.invoiceNumber}<br><strong>${t.customer}:</strong> ${inv.customerName || t.walkIn}</div>
    <div style="text-align:right"><strong>${t.date}:</strong> ${Utils.formatDateTime(inv.createdAt)}<br><strong>${t.payment}:</strong> ${inv.paymentMethod || 'Cash'}</div>
  </div>
  <table>
    <thead><tr>
      <th style="width:30px">#</th>
      <th>${t.item}</th>
      <th class="right">${t.rate}</th>
      <th class="center">${t.qty}</th>
      <th class="center">CGST (% & Amt)</th>
      <th class="center">SGST (% & Amt)</th>
      <th class="right">${t.amount}</th>
    </tr></thead>
    <tbody>${(inv.items || []).map((i, idx) => {
      const taxRate = i.taxRate || 0
      const cgstRate = taxRate / 2
      const sgstRate = taxRate / 2
      const itemSubtotal = i.price * i.qty
      const itemTax = (itemSubtotal * taxRate) / 100
      const cgstAmt = itemTax / 2
      const sgstAmt = itemTax / 2
      const itemTotalWithTax = itemSubtotal + itemTax
      return `<tr>
        <td>${idx + 1}</td>
        <td>${isTamil && i.nameTa ? i.nameTa : i.name}</td>
        <td class="right">${s.currency || '₹'} ${Number(i.price).toFixed(2)}</td>
        <td class="center">${i.qty}</td>
        <td class="center">${cgstRate}%<br><span style="font-size:11px;color:#555">${s.currency || '₹'} ${cgstAmt.toFixed(2)}</span></td>
        <td class="center">${sgstRate}%<br><span style="font-size:11px;color:#555">${s.currency || '₹'} ${sgstAmt.toFixed(2)}</span></td>
        <td class="right">${s.currency || '₹'} ${itemTotalWithTax.toFixed(2)}</td>
      </tr>`
    }).join('')}</tbody>
  </table>
  <div class="summary">
    <div class="summary-row"><span>${t.subtotal}</span><span>${s.currency || '₹'} ${(inv.subtotal || 0).toFixed(2)}</span></div>
    <div class="summary-row"><span>${t.cgst}</span><span>${s.currency || '₹'} ${totalCgst.toFixed(2)}</span></div>
    <div class="summary-row"><span>${t.sgst}</span><span>${s.currency || '₹'} ${totalSgst.toFixed(2)}</span></div>
    ${inv.discount > 0 ? `<div class="summary-row"><span>${t.discount}</span><span>- ${s.currency || '₹'} ${(inv.discount || 0).toFixed(2)}</span></div>` : ''}
    <div class="summary-total"><span>${t.total}</span><span>${s.currency || '₹'} ${(inv.total || 0).toFixed(2)}</span></div>
    ${(inv.balanceDue || 0) > 0 ? `<div class="summary-row" style="color:red;font-weight:700"><span>${isTamil ? 'நிலுவை' : 'Balance Due'}</span><span>${s.currency || '₹'} ${Number(inv.balanceDue).toFixed(2)}</span></div>` : ''}
  </div>
  <div class="footer">${isTamil ? (s.billQuoteTa || s.billQuote || t.thankyou) : (s.billQuote || t.thankyou)}</div>
  <script>window.onload=function(){window.print()}<\/script>
  </body></html>`

  const w = window.open('', '_blank', 'width=800,height=900')
  if (w) {
    w.document.write(html)
    w.document.close()
  }
}

export function ReceiptModal({ inv, settings, lang = 'en', setLang }) {
  const s = settings || { storeName: 'AYYANAR METALS AND FURNITURES', storeAddress: '', storePhone: '', storeEmail: '', currency: '₹' }
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en
  const isTamil = lang === 'ta'
  const totalCgst = (inv.taxAmount || 0) / 2
  const totalSgst = (inv.taxAmount || 0) / 2

  return (
    <div style={{ background: '#ffffff', color: '#111111', padding: '16px', borderRadius: '8px', border: '1px solid #e0e0e0', fontFamily: isTamil ? "'Noto Sans Tamil', sans-serif" : "'Segoe UI', Arial, sans-serif" }}>
      {setLang && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <select
            value={lang}
            onChange={e => setLang(e.target.value)}
            style={{ padding: '4px 8px', borderRadius: 4, background: '#f5f5f5', color: '#111', border: '1px solid #ccc', cursor: 'pointer' }}
          >
            <option value="en">🇬🇧 English</option>
            <option value="ta">🇮🇳 Tamil (தமிழ்)</option>
          </select>
        </div>
      )}

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <img
          src="/logo.jpg"
          alt="Logo"
          style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 8px', display: 'block', border: '1px solid #d4af37' }}
        />
        <h2 style={{ fontSize: '1.2rem', margin: '0 0 4px 0', color: '#111', fontWeight: 700 }}>{s.storeName}</h2>
        {s.storeAddress && <p style={{ fontSize: '.8rem', color: '#555', margin: '0 0 2px 0' }}>{s.storeAddress}</p>}
        <p style={{ fontSize: '.8rem', color: '#555', margin: '0 0 2px 0' }}>{s.storePhone} {s.storeEmail ? `| ${s.storeEmail}` : ''}</p>
        {s.storeGST && <p style={{ fontSize: '.75rem', color: '#777', margin: 0 }}>GSTIN: {s.storeGST}</p>}
      </div>

      {/* Bill Title Banner */}
      <div style={{ textAlign: 'center', fontSize: '.95rem', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', borderTop: '2px solid #111', borderBottom: '2px solid #111', padding: '6px 0', margin: '12px 0', color: '#111' }}>
        {t.bill}
      </div>

      {/* Meta Info */}
      <div style={{ borderBottom: '1px dashed #ccc', paddingBottom: '8px', marginBottom: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.85rem', color: '#111' }}>
          <span><strong>{t.invoiceNo}:</strong> {inv.invoiceNumber}</span>
          <span><strong>{t.date}:</strong> {Utils.formatDateTime(inv.createdAt)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', color: '#555', marginTop: 4 }}>
          <span><strong>{t.customer}:</strong> {inv.customerName || t.walkIn}</span>
          <span><strong>{t.payment}:</strong> {inv.paymentMethod || 'Cash'}</span>
        </div>
      </div>

      {/* Items Table */}
      <table style={{ width: '100%', fontSize: '.8rem', borderCollapse: 'collapse', marginBottom: '12px' }}>
        <thead>
          <tr style={{ background: '#111111', color: '#ffffff' }}>
            <th style={{ textAlign: 'left', padding: '6px 4px', width: 28 }}>#</th>
            <th style={{ textAlign: 'left', padding: '6px 4px' }}>{t.item}</th>
            <th style={{ textAlign: 'right', padding: '6px 4px' }}>{t.rate}</th>
            <th style={{ textAlign: 'center', padding: '6px 4px' }}>{t.qty}</th>
            <th style={{ textAlign: 'center', padding: '6px 4px' }}>CGST</th>
            <th style={{ textAlign: 'center', padding: '6px 4px' }}>SGST</th>
            <th style={{ textAlign: 'right', padding: '6px 4px' }}>{t.amount}</th>
          </tr>
        </thead>
        <tbody>
          {(inv.items || []).map((item, i) => {
            const taxRate = item.taxRate || 0
            const cgstRate = taxRate / 2
            const sgstRate = taxRate / 2
            const itemSubtotal = item.price * item.qty
            const itemTax = (itemSubtotal * taxRate) / 100
            const cgstAmt = itemTax / 2
            const sgstAmt = itemTax / 2
            const itemTotalWithTax = itemSubtotal + itemTax
            return (
              <tr key={i} style={{ background: i % 2 === 1 ? '#f9f9f9' : '#ffffff', borderBottom: '1px solid #eee' }}>
                <td style={{ padding: '6px 4px', color: '#666' }}>{i + 1}</td>
                <td style={{ padding: '6px 4px', color: '#111', fontWeight: 600 }}>{isTamil && item.nameTa ? item.nameTa : item.name}</td>
                <td style={{ textAlign: 'right', padding: '6px 4px', color: '#111' }}>{Utils.currency(item.price)}</td>
                <td style={{ textAlign: 'center', padding: '6px 4px', color: '#111' }}>{item.qty}</td>
                <td style={{ textAlign: 'center', fontSize: '.75rem', padding: '6px 4px', color: '#444' }}>
                  {cgstRate}%<br /><span style={{ color: '#777' }}>{Utils.currency(cgstAmt)}</span>
                </td>
                <td style={{ textAlign: 'center', fontSize: '.75rem', padding: '6px 4px', color: '#444' }}>
                  {sgstRate}%<br /><span style={{ color: '#777' }}>{Utils.currency(sgstAmt)}</span>
                </td>
                <td style={{ textAlign: 'right', padding: '6px 4px', color: '#111', fontWeight: 600 }}>{Utils.currency(itemTotalWithTax)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* Summary */}
      <div style={{ marginLeft: 'auto', maxWidth: 280, borderTop: '1px dashed #ccc', paddingTop: 8, fontSize: '.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', color: '#444' }}>
          <span>{t.subtotal}</span><span>{Utils.currency(inv.subtotal)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', color: '#444' }}>
          <span>{t.cgst}</span><span>{Utils.currency(totalCgst)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', color: '#444' }}>
          <span>{t.sgst}</span><span>{Utils.currency(totalSgst)}</span>
        </div>
        {inv.discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', color: '#444' }}>
            <span>{t.discount}</span><span>-{Utils.currency(inv.discount)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: '1.1rem', fontWeight: 800, borderTop: '2px solid #111', marginTop: 4, color: '#111' }}>
          <span>{t.total}</span>
          <span style={{ color: '#111' }}>{Utils.currency(inv.total)}</span>
        </div>
        {(inv.balanceDue || 0) > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '.85rem', color: '#d63031', fontWeight: 'bold' }}>
            <span>{isTamil ? 'நிலுவை' : 'Balance Due'}</span><span>{Utils.currency(inv.balanceDue)}</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ textAlign: 'center', marginTop: 18, fontSize: '.75rem', color: '#666', borderTop: '1px dashed #aaa', paddingTop: 10 }}>
        {isTamil ? (s.billQuoteTa || s.billQuote || t.thankyou) : (s.billQuote || t.thankyou)}
      </div>
    </div>
  )
}
