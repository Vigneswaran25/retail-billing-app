import { useState, useMemo, useEffect, useRef } from 'react'
import { useApp } from '../../context/AppContext.jsx'
import Store, { Utils } from '../../store/store.js'
import { ReceiptModal, printReceipt } from '../ui/Receipt.jsx'

export default function Billing() {
  const { cart, setCart, posDiscount, setPosDiscount, posDiscountType, setPosDiscountType, openModal, closeModal, toast, addToCartById, cartFocusTrigger, settings, editInvoiceData, setEditInvoiceData, navigate } = useApp()
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [billLang, setBillLang] = useState('en')
  const [showHeld, setShowHeld] = useState(false)
  const [heldBills, setHeldBills] = useState(() => {
    try { return JSON.parse(localStorage.getItem('heldBills') || '[]') } catch { return [] }
  })

  const [products, setProducts] = useState([])
  const [customers, setCustomers] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  
  const [amountPaid, setAmountPaid] = useState('')
  const [editInvoiceId, setEditInvoiceId] = useState(null)
  const [selectedCustomer, setSelectedCustomer] = useState('')
  const [selectedPayment, setSelectedPayment] = useState('Cash')

  const firstRateInputRef = useRef(null)

  useEffect(() => {
    if (cartFocusTrigger > 0 && cart.length > 0) {
      const timer = setTimeout(() => {
        if (firstRateInputRef.current) {
          firstRateInputRef.current.focus()
          firstRateInputRef.current.select()
        }
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [cartFocusTrigger])

  const refresh = async () => {
    try {
      const [prods, custs, cats] = await Promise.all([
        Store.getProducts({ inStock: true }), // Only fetch in-stock products
        Store.getCustomers(),
        Store.getCategories()
      ])
      setProducts(prods)
      setCustomers(custs)
      setCategories(cats)
    } catch (err) {
      toast('Failed to load POS data: ' + err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { 
    refresh()
  }, [])

  // Handle edit invoice data coming from Invoices page
  useEffect(() => {
    if (editInvoiceData && !loading) {
      setEditInvoiceId(editInvoiceData.id)
      setCart(editInvoiceData.items.map(i => ({
        productId: i.productId,
        name: i.name,
        nameTa: i.nameTa || '',
        price: i.price,
        qty: parseFloat(i.qty),
        taxRate: i.taxRate
      })))
      setPosDiscount(editInvoiceData.discount || 0)
      setPosDiscountType(editInvoiceData.discountType || '%')
      setAmountPaid(editInvoiceData.amountPaid || '')
      setSelectedCustomer(editInvoiceData.customerId || '')
      setSelectedPayment(editInvoiceData.paymentMethod || 'Cash')
      setEditInvoiceData(null)
    }
  }, [editInvoiceData, loading])

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase().trim()
    return products.filter(p =>
      (!q || p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q)) &&
      (!catFilter || String(p.category) === catFilter || String(p.categoryId) === catFilter)
    )
  }, [products, search, catFilter])

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0)
  const taxAmount = cart.reduce((s, c) => s + (c.price * c.qty * c.taxRate / 100), 0)
  const discountAmt = posDiscountType === '%' ? subtotal * posDiscount / 100 : posDiscount
  const total = Math.max(0, subtotal + taxAmount - discountAmt)

  const updateQty = (idx, value) => {
    setCart(prev => {
      const updated = [...prev]
      const item = { ...updated[idx] }
      item.rawQty = value
      const p = products.find(prod => String(prod.id) === String(item.productId))
      let parsed = parseFloat(value)
      if (isNaN(parsed)) parsed = 0
      if (parsed < 0) parsed = 0
      if (p && parsed > p.stock && editInvoiceId === null) {
        toast('Max stock reached', 'warning')
        parsed = p.stock
        item.rawQty = p.stock
      }
      item.qty = parsed
      updated[idx] = item
      return updated
    })
  }

  const updatePrice = (idx, value) => {
    setCart(prev => {
      const updated = [...prev]
      const item = { ...updated[idx] }
      item.rawPrice = value
      const parsed = parseFloat(value)
      item.price = isNaN(parsed) || parsed < 0 ? 0 : parsed
      updated[idx] = item
      return updated
    })
  }

  const updateTaxRate = (idx, value) => {
    setCart(prev => {
      const updated = [...prev]
      const item = { ...updated[idx] }
      item.rawTaxRate = value
      const parsed = parseFloat(value)
      item.taxRate = isNaN(parsed) || parsed < 0 ? 0 : parsed
      updated[idx] = item
      return updated
    })
  }

  const holdBill = () => {
    if (cart.length === 0) { toast('Cart is empty — nothing to hold', 'warning'); return }
    const label = `Hold #${heldBills.length + 1} (${cart.length} item${cart.length > 1 ? 's' : ''})`
    const held = { id: Date.now(), label, cart, posDiscount, posDiscountType }
    const updated = [...heldBills, held]
    setHeldBills(updated)
    localStorage.setItem('heldBills', JSON.stringify(updated))
    setCart([])
    setPosDiscount(0)
    setPosDiscountType('%')
    setShowHeld(true)
    toast(`Bill held: ${label}`, 'success')
  }

  const resumeBill = (id) => {
    const bill = heldBills.find(h => h.id === id)
    if (!bill) return
    if (cart.length > 0 && !window.confirm('Current cart will be cleared. Resume held bill?')) return
    setCart(bill.cart)
    setPosDiscount(bill.posDiscount)
    setPosDiscountType(bill.posDiscountType)
    const updated = heldBills.filter(h => h.id !== id)
    setHeldBills(updated)
    localStorage.setItem('heldBills', JSON.stringify(updated))
    setShowHeld(false)
    toast(`Resumed: ${bill.label}`, 'success')
  }

  const deleteHeld = (id) => {
    const updated = heldBills.filter(h => h.id !== id)
    setHeldBills(updated)
    localStorage.setItem('heldBills', JSON.stringify(updated))
    toast('Held bill removed', 'info')
  }

  const handleAddToCart = (productId) => {
    addToCartById(productId)
  }

  const handlePrint = (inv) => {
    printReceipt(inv, settings, billLang)
  }

  const showReceipt = (inv) => {
    openModal(
      'Receipt — ' + inv.invoiceNumber,
      <ReceiptModal inv={inv} settings={settings} lang={billLang} setLang={setBillLang} />,
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-secondary" onClick={() => handlePrint(inv)}>
          <i className="fas fa-print" /> Print
        </button>
        <button className="btn btn-primary" onClick={() => { closeModal(); refresh() }}>
          <i className="fas fa-check" /> Done
        </button>
      </div>
    )
  }

  const completeSale = async () => {
    if (cart.length === 0) { toast('Cart is empty', 'error'); return }
    const custId = selectedCustomer
    const payMethod = selectedPayment
    const cust = custId ? customers.find(c => String(c.id) === String(custId)) : null
    
    try {
      const invoicePayload = {
        customerId: custId,
        customerName: cust ? cust.name : 'Walk-in Customer',
        items: cart.map(c => ({ productId: c.productId, name: c.name, nameTa: c.nameTa || '', price: c.price, qty: c.qty, taxRate: c.taxRate, total: c.price * c.qty })),
        subtotal: Math.round(subtotal * 100) / 100,
        taxAmount: Math.round(taxAmount * 100) / 100,
        discount: Math.round(discountAmt * 100) / 100,
        discountType: posDiscountType,
        total: Math.round(total * 100) / 100,
        paymentMethod: payMethod,
        amountPaid: amountPaid === '' ? Math.round(total * 100) / 100 : parseFloat(amountPaid),
        notes: ''
      }
      
      let inv;
      if (editInvoiceId) {
        inv = await Store.updateInvoice(editInvoiceId, invoicePayload)
        toast('Invoice updated successfully! Invoice: ' + inv.invoiceNumber, 'success')
      } else {
        inv = await Store.addInvoice(invoicePayload)
        toast('Sale completed! Invoice: ' + inv.invoiceNumber, 'success')
      }
      
      setCart([])
      setPosDiscount(0)
      setPosDiscountType('%')
      setAmountPaid('')
      setEditInvoiceId(null)
      setSelectedCustomer('')
      setSelectedPayment('Cash')
      showReceipt(inv)
    } catch (err) {
      toast('Failed to process sale: ' + err.message, 'error')
    }
  }

  if (loading) return (
    <div className="card" style={{ padding: 40, textAlign: 'center' }}>
      <i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: 'var(--accent)' }} />
    </div>
  )

  const s = settings || { paymentMethods: ['Cash', 'Card', 'UPI'] }

  return (
    <div className="pos-layout">
      {/* Product Grid */}
      <div className="pos-products">
        <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Search products by name or SKU..."
            className="table-search"
            style={{ flex: 1, minWidth: 200 }}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select style={{ height: 40 }} value={catFilter} onChange={e => setCatFilter(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="pos-product-grid">
          {filteredProducts.length > 0 ? filteredProducts.map(p => (
            <div key={p.id} className="pos-product-card" onClick={() => handleAddToCart(p.id)}>
              <div style={{ width: 44, height: 44, borderRadius: 8, background: 'rgba(108,92,231,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px', fontSize: '1.2rem', color: 'var(--accent-light)' }}>
                <i className="fas fa-box" />
              </div>
              <div className="product-name">{p.name}</div>
              <div className="product-price">{Utils.currency(p.price)}</div>
              <div className="product-stock">Stock: {p.stock}</div>
            </div>
          )) : (
            <div className="empty-state" style={{ gridColumn: '1/-1' }}>
              <i className="fas fa-search" />
              <h3>No products found</h3>
            </div>
          )}
        </div>
      </div>

      {/* Cart */}
      <div className="pos-cart">
        <div className="pos-cart-header">
          <span><i className="fas fa-shopping-cart" style={{ marginRight: 8 }} />Cart ({cart.reduce((s, c) => s + c.qty, 0)} items)</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {editInvoiceId && (
              <div style={{ padding: '4px 10px', background: 'rgba(231, 76, 60, 0.15)', color: '#e74c3c', borderRadius: 6, fontSize: '.8rem', fontWeight: 600, display: 'flex', alignItems: 'center' }}>
                Editing Mode
              </div>
            )}
            <button
              className="btn btn-sm"
              title="Hold current bill"
              style={{ background: 'rgba(253,203,110,0.15)', color: '#fdcb6e', border: '1px solid rgba(253,203,110,0.3)' }}
              onClick={holdBill}
            >
              <i className="fas fa-pause-circle" /> Hold
            </button>
            {heldBills.length > 0 && (
              <button
                className="btn btn-sm"
                title="View held bills"
                style={{ background: 'rgba(108,92,231,0.15)', color: 'var(--accent-light)', border: '1px solid rgba(108,92,231,0.3)', position: 'relative' }}
                onClick={() => setShowHeld(p => !p)}
              >
                <i className="fas fa-layer-group" />
                <span style={{ marginLeft: 4 }}>Held</span>
                <span style={{ marginLeft: 4, background: 'var(--accent)', color: '#fff', borderRadius: '50%', fontSize: '.65rem', padding: '1px 6px', fontWeight: 700 }}>{heldBills.length}</span>
              </button>
            )}
            <button className="btn btn-sm btn-secondary" onClick={() => setCart([])}>
              <i className="fas fa-trash" /> Clear
            </button>
          </div>
        </div>

        {/* Held Bills Panel */}
        {showHeld && heldBills.length > 0 && (
          <div style={{ margin: '0 0 8px 0', background: 'rgba(108,92,231,0.08)', border: '1px solid rgba(108,92,231,0.2)', borderRadius: 10, padding: 10 }}>
            <div style={{ fontSize: '.75rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>Held Bills</div>
            {heldBills.map(h => (
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', marginBottom: 4, background: 'var(--bg-card)', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: '.82rem', fontWeight: 600 }}>{h.label}</div>
                  <div style={{ fontSize: '.72rem', color: 'var(--text-muted)' }}>{h.cart.length} item{h.cart.length > 1 ? 's' : ''} · ₹{h.cart.reduce((s, c) => s + c.price * c.qty, 0).toFixed(2)}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-sm"
                    style={{ background: 'rgba(0,184,148,0.15)', color: '#00b894', border: '1px solid rgba(0,184,148,0.3)', padding: '3px 10px', fontSize: '.78rem' }}
                    onClick={() => resumeBill(h.id)}
                  >
                    <i className="fas fa-play" /> Resume
                  </button>
                  <button
                    className="btn btn-sm btn-secondary"
                    style={{ padding: '3px 8px', fontSize: '.78rem' }}
                    onClick={() => deleteHeld(h.id)}
                  >
                    <i className="fas fa-times" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pos-cart-items">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <i className="fas fa-shopping-basket" />
              <p>Cart is empty</p>
              <p style={{ fontSize: '.8rem' }}>Click products to add</p>
            </div>
          ) : cart.map((c, idx) => (
            <div key={idx} style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              padding: '10px 12px',
              marginBottom: 8,
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}>
              {/* Item Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--text-primary)' }}>{c.name}</span>
                  {c.nameTa && <span style={{ fontSize: '.78rem', color: 'var(--text-muted)', marginLeft: 6 }}>({c.nameTa})</span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--accent-light)' }}>
                    {Utils.currency(c.price * c.qty)}
                  </span>
                  <button
                    className="btn-icon"
                    title="Remove item"
                    onClick={() => setCart(prev => prev.filter((_, i) => i !== idx))}
                    style={{ color: 'var(--danger)', padding: '2px 6px' }}
                  >
                    <i className="fas fa-trash-alt" />
                  </button>
                </div>
              </div>

              {/* Item Controls Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', background: 'var(--bg-card)', padding: '6px 10px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.05)' }}>
                {/* Rate Input */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: '.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Rate:</span>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ position: 'absolute', left: 6, fontSize: '.75rem', color: 'var(--accent-light)', fontWeight: 700 }}>{s.currency || '₹'}</span>
                    <input
                      ref={idx === 0 ? firstRateInputRef : null}
                      type="number"
                      min="0"
                      step="0.01"
                      value={c.rawPrice !== undefined ? c.rawPrice : (c.price === 0 ? '' : c.price)}
                      placeholder="0.00"
                      onFocus={e => e.target.select()}
                      onChange={e => updatePrice(idx, e.target.value)}
                      onBlur={() => setCart(prev => prev.map((item, i) => i === idx ? { ...item, rawPrice: undefined } : item))}
                      style={{
                        width: 88,
                        padding: '4px 6px 4px 18px',
                        fontSize: '.85rem',
                        fontWeight: 700,
                        border: '1.5px solid var(--accent)',
                        borderRadius: 6,
                        background: 'var(--bg-input)',
                        color: 'var(--text-primary)',
                        textAlign: 'right'
                      }}
                    />
                  </div>
                  {c.originalPrice !== undefined && c.price !== c.originalPrice && (
                    <button
                      className="btn-icon"
                      tabIndex={-1}
                      title={`Reset to catalog price (${Utils.currency(c.originalPrice)})`}
                      onClick={() => updatePrice(idx, c.originalPrice)}
                      style={{ fontSize: '.75rem', color: 'var(--warning)', padding: '2px 4px' }}
                    >
                      <i className="fas fa-undo" />
                    </button>
                  )}
                </div>

                {/* Qty Input */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: '.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Qty:</span>
                  <button
                    tabIndex={-1}
                    onClick={() => updateQty(idx, Math.max(0, c.qty - 1))}
                    style={{ width: 24, height: 24, borderRadius: 4, background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}
                  >-</button>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={c.rawQty !== undefined ? c.rawQty : (c.qty === 0 ? '' : c.qty)}
                    onFocus={e => e.target.select()}
                    onChange={e => updateQty(idx, e.target.value)}
                    onBlur={() => {
                      setCart(prev => prev.filter((item, i) => {
                        if (i !== idx) return true
                        return item.qty > 0
                      }).map((item, i) => i === idx ? { ...item, rawQty: undefined } : item))
                    }}
                    style={{ width: 52, textAlign: 'center', padding: '4px 2px', fontSize: '.85rem', fontWeight: 700, borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg-input)' }}
                  />
                  <button
                    tabIndex={-1}
                    onClick={() => updateQty(idx, c.qty + 1)}
                    style={{ width: 24, height: 24, borderRadius: 4, background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}
                  >+</button>
                </div>

                {/* Tax Input */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                  <span style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>Tax:</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={c.rawTaxRate !== undefined ? c.rawTaxRate : (c.taxRate === 0 ? '' : c.taxRate)}
                    onFocus={e => e.target.select()}
                    onChange={e => updateTaxRate(idx, e.target.value)}
                    onBlur={() => setCart(prev => prev.map((item, i) => i === idx ? { ...item, rawTaxRate: undefined } : item))}
                    style={{ width: 44, padding: '3px 4px', fontSize: '.8rem', textAlign: 'right', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg-input)' }}
                  />
                  <span style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>%</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="pos-cart-footer">
          <div className="cart-summary-row"><span>Subtotal</span><span>{Utils.currency(subtotal)}</span></div>
          <div className="cart-discount-row">
            <input
              type="number"
              placeholder="Discount"
              value={posDiscount === 0 ? '' : posDiscount}
              min={0}
              onFocus={e => e.target.select()}
              onChange={e => setPosDiscount(parseFloat(e.target.value) || 0)}
              onBlur={e => { if (e.target.value === '') setPosDiscount(0) }}
            />
            <select value={posDiscountType} onChange={e => setPosDiscountType(e.target.value)}>
              <option value="%">%</option>
              <option value="flat">{s.currency}</option>
            </select>
          </div>
          <div className="cart-summary-row"><span>Tax</span><span>{Utils.currency(taxAmount)}</span></div>
          <div className="cart-summary-row"><span>Discount</span><span>- {Utils.currency(discountAmt)}</span></div>
          <div className="cart-summary-row total"><span>Total</span><span>{Utils.currency(total)}</span></div>
          <div className="cart-summary-row" style={{ marginTop: 8 }}>
            <span style={{ fontWeight: 600 }}>Amount Paid</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span>{s.currency}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={total.toFixed(2)}
                value={amountPaid}
                onFocus={e => e.target.select()}
                onChange={e => setAmountPaid(e.target.value)}
                style={{ width: 90, textAlign: 'right', padding: '4px', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg-secondary)', fontWeight: 600 }}
              />
            </div>
          </div>
          {amountPaid !== '' && parseFloat(amountPaid) < total && (
            <div className="cart-summary-row" style={{ color: '#e74c3c' }}>
              <span style={{ fontWeight: 600 }}>Balance Due</span>
              <span style={{ fontWeight: 600 }}>{Utils.currency(total - parseFloat(amountPaid))}</span>
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <label style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>Customer</label>
            <select id="pos-customer" style={{ width: '100%', marginTop: 4, height: 40 }} value={selectedCustomer} onChange={e => setSelectedCustomer(e.target.value)}>
              <option value="">Walk-in Customer</option>
              {customers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.phone || ''})</option>)}
            </select>
          </div>
          <div style={{ marginTop: 8 }}>
            <label style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>Payment Method</label>
            <select id="pos-payment" style={{ width: '100%', marginTop: 4, height: 40 }} value={selectedPayment} onChange={e => setSelectedPayment(e.target.value)}>
              {(s.paymentMethods || ['Cash', 'Card', 'UPI']).map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div style={{ marginTop: 8 }}>
            <label style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>
              <i className="fas fa-language" style={{ marginRight: 5 }} />Bill Language
            </label>
            <select
              value={billLang}
              onChange={e => setBillLang(e.target.value)}
              style={{ width: '100%', marginTop: 4, height: 40 }}
            >
              <option value="en">🇬🇧 English</option>
              <option value="ta">🇮🇳 Tamil (தமிழ்)</option>
            </select>
          </div>
          <button
            className="btn btn-primary pos-pay-btn"
            onClick={completeSale}
            disabled={cart.length === 0}
          >
            <i className={`fas ${editInvoiceId ? 'fa-save' : 'fa-check-circle'}`} /> {editInvoiceId ? 'Update Invoice' : 'Complete Sale'}
          </button>
        </div>
      </div>
    </div>
  )
}
