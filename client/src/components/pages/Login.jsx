import { useState } from 'react'
import Store from '../../store/store.js'

export default function Login({ onLogin }) {
  const [shopCode, setShopCode] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!username || !password) {
      setError('Please enter username and password.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const user = await Store.login(username, password, shopCode)
      onLogin(user)
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logo}>
            <i className="fas fa-bolt" />
          </div>
          <h1 style={styles.title}>RetailPro Billing</h1>
          <p style={styles.subtitle}>Sign in to access your shop workspace</p>
        </div>

        {error && (
          <div style={styles.errorAlert}>
            <i className="fas fa-exclamation-circle" style={{ marginRight: 8 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} autoComplete="off">
          <div style={styles.formGroup}>
            <label style={styles.label}>
              Shop Code <span style={{ color: '#8b8fa3', fontWeight: 400 }}>(optional for Super Admin)</span>
            </label>
            <div style={styles.inputWrapper}>
              <i className="fas fa-store" style={styles.inputIcon} />
              <input
                type="text"
                name="shop_code_field"
                style={styles.input}
                placeholder="e.g. ayyanar-metal, abc-fruits"
                value={shopCode}
                onChange={e => setShopCode(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Username</label>
            <div style={styles.inputWrapper}>
              <i className="fas fa-user" style={styles.inputIcon} />
              <input
                type="text"
                name="login_user_field"
                style={styles.input}
                placeholder="Enter username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="off"
                readOnly
                onFocus={e => e.target.removeAttribute('readonly')}
              />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Password</label>
            <div style={styles.inputWrapper}>
              <i className="fas fa-lock" style={styles.inputIcon} />
              <input
                type="password"
                name="login_pass_field"
                style={styles.input}
                placeholder="Enter password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="new-password"
                readOnly
                onFocus={e => e.target.removeAttribute('readonly')}
              />
            </div>
          </div>

          <button
            type="submit"
            style={{
              ...styles.button,
              ...(loading || !username || !password ? styles.buttonDisabled : {})
            }}
            disabled={loading || !username || !password}
          >
            {loading ? <i className="fas fa-spinner fa-spin" /> : 'Sign In'}
          </button>
        </form>

        <div style={styles.footer}>
          Multi-Tenant Cloud POS · Isolated Shop Databases
        </div>
      </div>
    </div>
  )
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #1e2130 0%, #2d3348 100%)',
    padding: '20px'
  },
  card: {
    width: '100%',
    maxWidth: '430px',
    background: '#2d3348',
    borderRadius: '16px',
    padding: '36px',
    boxShadow: '0 20px 40px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
  },
  header: {
    textAlign: 'center',
    marginBottom: '26px'
  },
  logo: {
    width: '56px',
    height: '56px',
    background: 'linear-gradient(135deg, #6c5ce7 0%, #a29bfe 100%)',
    borderRadius: '14px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '24px',
    color: '#fff',
    margin: '0 auto 12px',
    boxShadow: '0 8px 16px rgba(108,92,231,0.3)'
  },
  title: {
    margin: '0 0 6px',
    fontSize: '25px',
    color: '#fff',
    fontWeight: '700'
  },
  subtitle: {
    margin: 0,
    color: '#8b8fa3',
    fontSize: '14px'
  },
  errorAlert: {
    background: 'rgba(255, 118, 117, 0.1)',
    color: '#ff7675',
    padding: '12px 16px',
    borderRadius: '8px',
    marginBottom: '18px',
    fontSize: '13px',
    display: 'flex',
    alignItems: 'center',
    border: '1px solid rgba(255, 118, 117, 0.2)'
  },
  formGroup: {
    marginBottom: '16px'
  },
  label: {
    display: 'block',
    marginBottom: '6px',
    color: '#b2b5c4',
    fontSize: '13px',
    fontWeight: '500'
  },
  inputWrapper: {
    position: 'relative'
  },
  inputIcon: {
    position: 'absolute',
    left: '14px',
    top: '50%',
    transform: 'translateY(-50%)',
    color: '#6c5ce7',
    fontSize: '15px'
  },
  input: {
    width: '100%',
    height: '46px',
    background: 'rgba(20, 23, 34, 0.5)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '10px',
    padding: '0 14px 0 42px',
    color: '#fff',
    fontSize: '14px',
    transition: 'all 0.2s',
    outline: 'none'
  },
  button: {
    width: '100%',
    height: '48px',
    background: '#6c5ce7',
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
    marginTop: '8px',
    transition: 'all 0.2s',
    boxShadow: '0 4px 12px rgba(108,92,231,0.3)'
  },
  buttonDisabled: {
    background: '#4a4d61',
    color: '#8b8fa3',
    cursor: 'not-allowed',
    boxShadow: 'none'
  },
  footer: {
    marginTop: '24px',
    textAlign: 'center',
    color: '#63677c',
    fontSize: '12px'
  }
}
