import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext.jsx'
import Store, { Utils } from '../../store/store.js'
import { ReceiptModal, printReceipt } from '../ui/Receipt.jsx'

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
    return invoices
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .filter(inv => {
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

  const viewInvoice = (inv) => {
    let currentLang = 'en'
    const setLang = (newLang) => {
      currentLang = newLang
      viewInvoiceModal(newLang)
    }

    const viewInvoiceModal = (langToUse) => {
      openModal(
        'Receipt — ' + inv.invoiceNumber,
        <ReceiptModal inv={inv} settings={settings} lang={langToUse} setLang={setLang} />,
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary" onClick={() => printReceipt(inv, settings, currentLang)}>
            <i className="fas fa-print" /> Print
          </button>
          <button className="btn btn-primary" onClick={closeModal}>
            <i className="fas fa-check" /> Done
          </button>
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
