import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext.jsx'
import Store, { Utils } from '../../store/store.js'

const TRANSLATIONS = {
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
    tax: 'Tax',
    discount: 'Discount',
    total: 'TOTAL',
    payment: 'Payment',
    thankyou: 'Thank you for shopping with us!',
    gst: 'GST',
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
    tax: 'வரி',
    discount: 'தள்ளுபடி',
    total: 'மொத்தம்',
    payment: 'கட்டணம்',
    thankyou: 'எங்களுடன் கொள்முதல் செய்ததற்கு நன்றி!',
    gst: 'ஜிஎஸ்டி',
  }
}

function ReceiptView({ inv, lang = 'en', setLang }) {
  const { settings } = useApp()
  const s = settings || { storeName: 'AYYANAR METALS AND FURNITURES', storeAddress: '', storePhone: '', storeEmail: '', currency: '₹' }
  const t = TRANSLATIONS[lang]
  const isTamil = lang === 'ta'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <select value={lang} onChange={e => setLang(e.target.value)} style={{ padding: '4px 8px', borderRadius: 4 }}>
          <option value="en">🇬🇧 English</option>
          <option value="ta">🇮🇳 Tamil (தமிழ்)</option>
        </select>
      </div>
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <img
          src="/logo.jpg"
          alt="Logo"
          style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 8px', display: 'block', border: '1px solid #d4af37' }}
        />
        <h2 style={{ fontSize: '1.2rem' }}>{s.storeName}</h2>
        <p style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>{s.storeAddress}</p>
        <p style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>{s.storePhone} | {s.storeEmail}</p>
        {s.storeGST && <p style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>GST: {s.storeGST}</p>}
      </div>
      <div style={{ borderTop: '1px dashed var(--border)', borderBottom: '1px dashed var(--border)', padding: '8px 0', margin: '8px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.85rem' }}>
          <span><strong>{inv.invoiceNumber}</strong></span><span>{Utils.formatDateTime(inv.createdAt)}</span>
        </div>
        <div style={{ fontSize: '.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>Customer: {inv.customerName}</div>
      </div>
      <table style={{ width: '100%', fontSize: '.8rem', margin: '8px 0' }}>
        <thead><tr><th style={{ textAlign: 'left', padding: '4px 0' }}>{t.item}</th><th style={{ textAlign: 'center' }}>{t.qty}</th><th style={{ textAlign: 'right' }}>{t.rate}</th><th style={{ textAlign: 'right' }}>{t.amount}</th></tr></thead>
        <tbody>
          {inv.items.map((item, i) => (
            <tr key={i}><td style={{ padding: '4px 0' }}>{isTamil && item.nameTa ? item.nameTa : item.name}</td><td style={{ textAlign: 'center' }}>{item.qty}</td><td style={{ textAlign: 'right' }}>{Utils.currency(item.price)}</td><td style={{ textAlign: 'right' }}>{Utils.currency(item.total)}</td></tr>
          ))}
        </tbody>
      </table>
      <div style={{ borderTop: '1px dashed var(--border)', paddingTop: 8, fontSize: '.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}><span>{t.subtotal}</span><span>{Utils.currency(inv.subtotal)}</span></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}><span>{t.tax}</span><span>{Utils.currency(inv.taxAmount)}</span></div>
        {inv.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}><span>{t.discount}</span><span>-{Utils.currency(inv.discount)}</span></div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: '1.1rem', fontWeight: 800, borderTop: '1px solid var(--border)', marginTop: 4 }}>
          <span>{t.total}</span><span style={{ color: 'var(--accent-light)' }}>{Utils.currency(inv.total)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '.8rem', color: 'var(--text-secondary)' }}><span>Paid</span><span>{Utils.currency(inv.amountPaid || 0)}</span></div>
        {(inv.balanceDue || 0) > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '.8rem', color: 'red', fontWeight: 'bold' }}><span>Balance Due</span><span>{Utils.currency(inv.balanceDue)}</span></div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '.8rem', color: 'var(--text-secondary)' }}><span>{t.payment}</span><span>{inv.paymentMethod}</span></div>
      </div>
      <div style={{ textAlign: 'center', marginTop: 16, fontSize: '.75rem', color: 'var(--text-muted)' }}>{t.thankyou}</div>
    </div>
  )
}

export default function Invoices() {
  const { openModal, closeModal, toast, settings, setEditInvoiceData, navigate } = useApp()
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const refresh = async () => {
    try {
      const data = await Store.getInvoices()
      setInvoices(data)
    } catch (err) {
      toast('Failed to load invoices: ' + err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { refresh() }, [])

  const filtered = useMemo(() => {
    return invoices.slice().reverse().filter(inv => {
      const q = search.toLowerCase().trim()
      const matchQ = !q || inv.invoiceNumber.toLowerCase().includes(q) || (inv.customerName || '').toLowerCase().includes(q)
      const matchStatus = !statusFilter || inv.paymentStatus === statusFilter
      const d = new Date(inv.createdAt)
      const from = dateFrom ? new Date(dateFrom) : null
      const to = dateTo ? new Date(dateTo + 'T23:59:59') : null
      const matchDate = (!from || d >= from) && (!to || d <= to)
      return matchQ && matchStatus && matchDate
    })
  }, [invoices, search, statusFilter, dateFrom, dateTo])

  const printReceipt = (inv, lang = 'en') => {
    const s = settings || { storeName: 'AYYANAR METALS AND FURNITURES', storeAddress: '', storePhone: '', currency: '₹' }
    const t = TRANSLATIONS[lang]
    const isTamil = lang === 'ta'
    const fontLink = isTamil
      ? `<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil&display=swap" rel="stylesheet">`
      : ''
    const fontFamily = isTamil ? `'Noto Sans Tamil', sans-serif` : `'Segoe UI', Arial, sans-serif`
    
    const html = `<html><head>${fontLink}<style>body{font-family:${fontFamily};font-size:12px;max-width:300px;margin:0 auto;padding:10px}table{width:100%;border-collapse:collapse}td,th{padding:3px 0;text-align:left}th{border-bottom:1px solid #000}.total{font-size:16px;font-weight:bold;border-top:2px solid #000;padding-top:6px}.right{text-align:right}.center{text-align:center}hr{border:none;border-top:1px dashed #000}</style></head><body>
      <div class="center"><img src="/logo.jpg" alt="Logo" style="width:50px;height:50px;border-radius:50%;object-fit:cover;margin-bottom:6px"><br><strong>${s.storeName}</strong><br>${s.storeAddress}<br>${s.storePhone}</div><hr>
      <div><strong>${t.invoiceNo}:</strong> ${inv.invoiceNumber} | ${Utils.formatDateTime(inv.createdAt)}<br><strong>${t.customer}:</strong> ${inv.customerName || t.walkIn}</div><hr>
      <table><tr><th>${t.item}</th><th class="right">${t.qty}</th><th class="right">${t.amount}</th></tr>${inv.items.map(i => `<tr><td>${isTamil && i.nameTa ? i.nameTa : i.name}</td><td class="right">${i.qty}</td><td class="right">${i.total.toFixed(2)}</td></tr>`).join('')}</table><hr>
      <div>${t.subtotal}: <span style="float:right">${inv.subtotal.toFixed(2)}</span></div>
      <div>${t.tax}: <span style="float:right">${inv.taxAmount.toFixed(2)}</span></div>
      ${inv.discount > 0 ? `<div>${t.discount}: <span style="float:right">-${inv.discount.toFixed(2)}</span></div>` : ''}
      <div class="total">${t.total}: <span style="float:right">${s.currency} ${inv.total.toFixed(2)}</span></div>
      <div>Paid: <span style="float:right">${s.currency} ${(inv.amountPaid || 0).toFixed(2)}</span></div>
      ${(inv.balanceDue || 0) > 0 ? `<div style="color:red;font-weight:bold">Balance Due: <span style="float:right">${s.currency} ${(inv.balanceDue || 0).toFixed(2)}</span></div>` : ''}
      <div>${t.payment}: ${inv.paymentMethod}</div><hr><div class="center">${t.thankyou}</div>
      <script>window.onload=function(){window.print()}<\/script></body></html>`
    const w = window.open('', '_blank', 'width=350,height=500')
    w.document.write(html); w.document.close()
  }

  const viewInvoice = (inv) => {
    let currentLang = 'en'
    const setLang = (newLang) => {
      currentLang = newLang
      // Re-render modal to show selected language preview
      viewInvoiceModal(newLang)
    }

    const viewInvoiceModal = (langToUse) => {
      openModal(
        'Receipt — ' + inv.invoiceNumber,
        <ReceiptView inv={inv} lang={langToUse} setLang={setLang} />,
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary" onClick={() => printReceipt(inv, currentLang)}><i className="fas fa-print" /> Print</button>
          <button className="btn btn-primary" onClick={closeModal}><i className="fas fa-check" /> Done</button>
        </div>
      )
    }
    viewInvoiceModal(currentLang)
  }

  const editInvoice = (inv) => {
    if (inv.paymentStatus === 'cancelled') {
      toast('Cannot edit a cancelled invoice', 'warning')
      return
    }
    setEditInvoiceData(inv)
    navigate('billing')
  }

  const recordPayment = (inv) => {
    if (inv.paymentStatus === 'cancelled') {
      toast('Cannot record payment for cancelled invoice', 'warning')
      return
    }
    if ((inv.balanceDue || 0) <= 0) {
      toast('No balance due', 'info')
      return
    }
    
    let amount = inv.balanceDue
    openModal(
      'Record Payment — ' + inv.invoiceNumber,
      <div className="form-group">
        <label>Amount (Balance: {Utils.currency(inv.balanceDue)})</label>
        <input type="number" step="0.01" defaultValue={amount} onChange={e => { amount = e.target.value }} />
      </div>,
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-secondary" onClick={closeModal}>Cancel</button>
        <button className="btn btn-primary" onClick={async () => {
          try {
            await Store.addPayment(inv.id, amount)
            closeModal(); toast('Payment recorded', 'success'); refresh()
          } catch (err) { toast(err.message, 'error') }
        }}>Save</button>
      </div>
    )
  }

  const cancelInvoice = (inv) => {
    if (inv.paymentStatus === 'cancelled') {
      toast('Already cancelled', 'info')
      return
    }
    if (window.confirm('Are you sure you want to cancel this invoice? Stock will be returned to inventory.')) {
      Store.cancelInvoice(inv.id)
        .then(() => { toast('Invoice cancelled', 'success'); refresh() })
        .catch(err => toast(err.message, 'error'))
    }
  }

  const exportInvoices = () => {
    let csv = 'InvoiceNumber,Customer,Subtotal,Tax,Discount,Total,PaymentMethod,Status,Date\n'
    invoices.forEach(i => { csv += `${i.invoiceNumber},"${i.customerName || 'Walk-in'}",${i.subtotal},${i.taxAmount},${i.discount || 0},${i.total},${i.paymentMethod},${i.paymentStatus},${i.createdAt}\n` })
    Utils.downloadFile(csv, 'invoices_export.csv', 'text/csv')
    toast('Invoices exported', 'info')
  }

  if (loading) return (
    <div className="card" style={{ padding: 40, textAlign: 'center' }}>
      <i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: 'var(--accent)' }} />
    </div>
  )

  return (
    <div className="card">
      <div className="data-toolbar">
        <div className="data-toolbar-left">
          <input type="text" placeholder="Search invoices..." className="table-search" value={search} onChange={e => setSearch(e.target.value)} />
          <select style={{ height: 40 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All Status</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <input type="date" style={{ height: 40 }} value={dateFrom} onChange={e => setDateFrom(e.target.value)} title="From date" />
          <input type="date" style={{ height: 40 }} value={dateTo} onChange={e => setDateTo(e.target.value)} title="To date" />
        </div>
        <div className="data-toolbar-right">
          <button className="btn btn-secondary" onClick={exportInvoices}><i className="fas fa-download" /> Export</button>
        </div>
      </div>
      <div className="table-wrapper">
        <table>
          <thead>
            <tr><th>Invoice #</th><th>Customer</th><th>Items</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th>Date</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>No invoices found</td></tr>
            ) : filtered.map(inv => (
              <tr key={inv.id}>
                <td style={{ color: 'var(--accent-light)', fontWeight: 600 }}>{inv.invoiceNumber}</td>
                <td>{inv.customerName || 'Walk-in'}</td>
                <td>{(inv.items || []).length}</td>
                <td style={{ fontWeight: 700 }}>{Utils.currency(inv.total)}</td>
                <td style={{ color: 'var(--success)' }}>{Utils.currency(inv.amountPaid || 0)}</td>
                <td style={{ color: (inv.balanceDue || 0) > 0 ? 'var(--danger)' : 'inherit' }}>{Utils.currency(inv.balanceDue || 0)}</td>
                <td><span className={`status-badge ${inv.paymentStatus}`}>{inv.paymentStatus}</span></td>
                <td style={{ color: 'var(--text-secondary)', fontSize: '.8rem' }}>{Utils.formatDateTime(inv.createdAt)}</td>
                <td>
                  <button className="btn-icon" onClick={() => viewInvoice(inv)} title="View"><i className="fas fa-eye" /></button>{' '}
                  <button className="btn-icon" onClick={() => editInvoice(inv)} title="Edit Invoice"><i className="fas fa-edit" /></button>{' '}
                  <button className="btn-icon" onClick={() => recordPayment(inv)} title="Record Payment" disabled={inv.paymentStatus === 'cancelled' || (inv.balanceDue || 0) <= 0}><i className="fas fa-money-bill" /></button>{' '}
                  <button className="btn-icon" onClick={() => cancelInvoice(inv)} title="Cancel Invoice" disabled={inv.paymentStatus === 'cancelled'} style={{ color: inv.paymentStatus === 'cancelled' ? '#ccc' : '#e74c3c' }}><i className="fas fa-ban" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 12, color: 'var(--text-muted)', fontSize: '.8rem' }}>Total: {filtered.length} invoices</div>
    </div>
  )
}
