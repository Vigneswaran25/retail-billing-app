import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext.jsx'
import Store, { Utils } from '../../store/store.js'

const BUSINESS_TYPES = [
  { value: 'retail', label: 'General Retail' },
  { value: 'metal', label: 'Metal & Hardware Shop' },
  { value: 'fruits', label: 'Fruits & Vegetables Shop' },
  { value: 'grocery', label: 'Grocery Store' },
  { value: 'supermarket', label: 'Supermarket' },
]

function slugifyShopCode(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
}

export default function Tenants() {
  const { toast } = useApp()
  const [tenants, setTenants] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [shopName, setShopName] = useState('')
  const [shopCode, setShopCode] = useState('')
  const [codeEdited, setCodeEdited] = useState(false)
  const [businessType, setBusinessType] = useState('retail')
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')

  const loadTenants = async () => {
    try {
      const list = await Store.getTenants()
      setTenants(list)
    } catch (err) {
      toast('Failed to load shops: ' + err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadTenants() }, [])

  const handleShopNameChange = (val) => {
    setShopName(val)
    if (!codeEdited) {
      setShopCode(slugifyShopCode(val))
    }
  }

  const handleCreateShop = async (e) => {
    e.preventDefault()
    if (!shopName || !shopCode || !username || !password) {
      toast('Please fill in all fields', 'warning')
      return
    }
    setSubmitting(true)
    try {
      const res = await Store.registerShop({
        shopName,
        shopCode,
        businessType,
        username,
        password,
      })
      toast(res.message || 'Shop created successfully!', 'success')
      setShopName('')
      setShopCode('')
      setCodeEdited(false)
      setBusinessType('retail')
      setUsername('admin')
      setPassword('')
      await loadTenants()
    } catch (err) {
      toast(err.message || 'Failed to register shop', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleStatus = async (t) => {
    const nextStatus = t.status === 'active' ? 'inactive' : 'active'
    try {
      await Store.updateTenantStatus(t.id, nextStatus)
      toast(`${t.shop_name} marked ${nextStatus}`, 'success')
      await loadTenants()
    } catch (err) {
      toast('Failed to update status: ' + err.message, 'error')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Register New Shop Card */}
      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <i className="fas fa-plus-circle" style={{ color: 'var(--accent-light)' }} />
          Register New Shop & Provision Database
        </h3>
        <form onSubmit={handleCreateShop} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: '.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Shop Name</label>
            <input
              type="text"
              placeholder="e.g. ABC Fruits Shop"
              value={shopName}
              onChange={e => handleShopNameChange(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Shop Code</label>
            <input
              type="text"
              placeholder="e.g. abc-fruits"
              value={shopCode}
              onChange={e => { setCodeEdited(true); setShopCode(e.target.value) }}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Business Type</label>
            <select value={businessType} onChange={e => setBusinessType(e.target.value)} style={{ width: '100%', height: 40 }}>
              {BUSINESS_TYPES.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: '.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Shop Admin Username</label>
            <input
              type="text"
              placeholder="admin"
              value={username}
              onChange={e => setUsername(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Shop Admin Password</label>
            <input
              type="password"
              placeholder="Min 6 characters"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ height: 40 }} disabled={submitting}>
            <i className={`fas ${submitting ? 'fa-spinner fa-spin' : 'fa-store'}`} />
            <span>{submitting ? 'Provisioning...' : 'Create Shop'}</span>
          </button>
        </form>
      </div>

      {/* Registered Shops Table */}
      <div className="card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="fas fa-database" style={{ color: 'var(--accent-light)' }} />
            Registered Shops ({tenants.length})
          </h3>
          <button type="button" className="btn btn-sm btn-secondary" onClick={loadTenants}>
            <i className="fas fa-sync-alt" /> Refresh
          </button>
        </div>

        {loading ? (
          <div style={{ padding: 30, textAlign: 'center' }}>
            <i className="fas fa-spinner fa-spin" style={{ fontSize: '1.5rem', color: 'var(--accent)' }} />
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Shop Name</th>
                  <th>Shop Code</th>
                  <th>Business Type</th>
                  <th>Database</th>
                  <th>Admin User</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map(t => (
                  <tr key={t.id}>
                    <td>#{t.id}</td>
                    <td style={{ fontWeight: 600 }}>{t.shop_name}</td>
                    <td><code>{t.shop_code}</code></td>
                    <td style={{ textTransform: 'capitalize' }}>{t.business_type}</td>
                    <td><code>{t.db_name}</code></td>
                    <td>{t.admin_username || '—'}</td>
                    <td>
                      <span
                        style={{
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontSize: '.75rem',
                          fontWeight: 600,
                          background: t.status === 'active' ? 'rgba(0,184,148,0.15)' : 'rgba(225,112,85,0.15)',
                          color: t.status === 'active' ? '#00b894' : '#e17055',
                        }}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>
                      {Utils.formatDate ? Utils.formatDate(t.created_at) : new Date(t.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => toggleStatus(t)}
                      >
                        {t.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
