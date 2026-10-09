import { useEffect, useState, type FormEvent } from 'react'
import { getParkingLots, login, logout, type ParkingLot, type User } from './api/client'
import './App.css'

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [district, setDistrict] = useState('')
  const [parkingLots, setParkingLots] = useState<ParkingLot[]>([])
  const [parkingLoading, setParkingLoading] = useState(false)
  const [parkingError, setParkingError] = useState('')

  useEffect(() => {
    if (!user) return
    setParkingLoading(true)
    setParkingError('')
    getParkingLots(district)
      .then(setParkingLots)
      .catch(() => setParkingError('Không thể tải danh sách bãi đỗ.'))
      .finally(() => setParkingLoading(false))
  }, [district, user])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      setUser(await login(email, password))
    } catch {
      setError('Email hoặc mật khẩu không chính xác.')
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    logout()
    setUser(null)
    setPassword('')
  }

  if (user) {
    return (
      <main className="parking-page">
        <header className="app-header">
          <div>
            <div className="brand-line"><span className="brand-mark small">SP</span><strong>Smart Parking</strong></div>
            <p className="eyebrow">DA NANG PARKING DIRECTORY</p>
          </div>
          <div className="header-actions">
            <span>{user.full_name} · {user.reputation_score} điểm</span>
            <button className="secondary-button compact" type="button" onClick={handleLogout}>Đăng xuất</button>
          </div>
        </header>
        <section className="parking-heading">
          <div>
            <p className="eyebrow">TÌM BÃI THEO KHU VỰC</p>
            <h1>Chọn bãi đỗ<br />gần bạn.</h1>
          </div>
          <label className="district-filter">
            Khu vực
            <select value={district} onChange={(event) => setDistrict(event.target.value)}>
              <option value="">Tất cả khu vực</option>
              <option value="Hai Chau">Hải Châu</option>
              <option value="Thanh Khe">Thanh Khê</option>
              <option value="Son Tra">Sơn Trà</option>
              <option value="Ngu Hanh Son">Ngũ Hành Sơn</option>
              <option value="Lien Chieu">Liên Chiểu</option>
              <option value="Cam Le">Cẩm Lệ</option>
              <option value="Hoa Vang">Hòa Vang</option>
            </select>
          </label>
        </section>
        {parkingLoading && <p className="state-message">Đang tìm bãi đỗ...</p>}
        {parkingError && <p className="error-message">{parkingError}</p>}
        {!parkingLoading && !parkingError && parkingLots.length === 0 && (
          <p className="state-message">Chưa có bãi đã duyệt trong khu vực này.</p>
        )}
        <section className="parking-grid">
          {parkingLots.map((lot) => {
            const mapQuery = lot.latitude !== null && lot.longitude !== null
              ? `${lot.latitude},${lot.longitude}`
              : encodeURIComponent(lot.address)
            return (
              <article className="parking-card" key={lot.id}>
                <div className="card-topline"><span>{lot.district ?? 'Đà Nẵng'}</span><span className="available-dot" /></div>
                <h2>{lot.name}</h2>
                <p className="lot-address">{lot.address}</p>
                <div className="lot-meta">
                  <strong>{lot.available_slots}</strong> / {lot.total_slots} chỗ trống
                </div>
                <a className="map-link" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noreferrer">
                  Mở Google Maps <span aria-hidden="true">↗</span>
                </a>
              </article>
            )
          })}
        </section>
        <p className="signed-in-copy page-footnote">Đã đăng nhập với vai trò {user.role}.</p>
      </main>
    )
  }

  return (
    <main className="login-layout">
      <section className="login-intro">
        <div className="brand-mark">SP</div>
        <p className="eyebrow">DA NANG · SMART PARKING</p>
        <h1>Đỗ xe nhẹ nhàng hơn.</h1>
        <p className="intro-copy">
          Tìm bãi theo khu vực, giữ chỗ trước và đến đúng nơi mà không phải vòng xe tìm chỗ.
        </p>
        <div className="city-line">
          <span className="signal-dot" />
          <span>Thanh Khê · Hải Châu · Sơn Trà</span>
        </div>
      </section>

      <section className="login-panel">
        <p className="eyebrow">WELCOME BACK</p>
        <h2>Đăng nhập</h2>
        <p className="panel-copy">Dùng email tài khoản của bạn để tiếp tục.</p>
        <form onSubmit={handleSubmit}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ban@example.com"
              autoComplete="email"
              required
            />
          </label>
          <label>
            Mật khẩu
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="error-message">{error}</p>}
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? 'Đang kiểm tra...' : 'Đăng nhập'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default App
