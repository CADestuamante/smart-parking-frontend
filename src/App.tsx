import { useEffect, useState, type FormEvent } from 'react'
import { createParkingLot, createReservation, getAdminDashboard, getManagerDashboard, getManagerReservations, getManageableLots, getMyReservations, getParkingLots, login, logout, registerUser, reviewParkingLot, type AdminDashboard, type ManagerDashboard, type ParkingLot, type Reservation, type User } from './api/client'
import './App.css'

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'driver' | 'manager'>('login')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [district, setDistrict] = useState('')
  const [parkingLots, setParkingLots] = useState<ParkingLot[]>([])
  const [parkingLoading, setParkingLoading] = useState(false)
  const [parkingError, setParkingError] = useState('')
  const [selectedLot, setSelectedLot] = useState<ParkingLot | null>(null)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [licensePlate, setLicensePlate] = useState('')
  const [guestPhone, setGuestPhone] = useState(user?.phone ?? '')
  const [booking, setBooking] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [bookingSuccess, setBookingSuccess] = useState<Reservation | null>(null)
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [lotFormOpen, setLotFormOpen] = useState(false)
  const [lotName, setLotName] = useState('')
  const [lotAddress, setLotAddress] = useState('')
  const [lotDistrict, setLotDistrict] = useState('Hai Chau')
  const [lotSlots, setLotSlots] = useState('')
  const [lotMessage, setLotMessage] = useState('')
  const [dashboard, setDashboard] = useState<ManagerDashboard | AdminDashboard | null>(null)
  const [managerReservations, setManagerReservations] = useState<Reservation[]>([])
  const [reviewLots, setReviewLots] = useState<ParkingLot[]>([])
  const [reviewMessage, setReviewMessage] = useState('')

  useEffect(() => {
    if (!user) return
    setParkingLoading(true)
    setParkingError('')
    getParkingLots(district)
      .then(setParkingLots)
      .catch(() => setParkingError('Không thể tải danh sách bãi đỗ.'))
      .finally(() => setParkingLoading(false))
  }, [district, user])

  useEffect(() => {
    if (!user || user.role !== 'DRIVER') return
    getMyReservations().then(setReservations).catch(() => setReservations([]))
  }, [user, bookingSuccess])

  useEffect(() => {
    if (!user || user.role === 'DRIVER') return
    if (user.role === 'ADMIN') {
      Promise.all([getAdminDashboard(), getManageableLots()])
        .then(([summary, lots]) => { setDashboard(summary); setReviewLots(lots) })
        .catch(() => setDashboard(null))
    } else {
      Promise.all([getManagerDashboard(), getManagerReservations()])
        .then(([summary, reservations]) => {
          setDashboard(summary)
          setManagerReservations(reservations)
        })
        .catch(() => setDashboard(null))
    }
  }, [user, bookingSuccess])

  async function reviewLot(lotId: number, approved: boolean) {
    try {
      await reviewParkingLot(lotId, approved)
      setReviewLots((lots) => lots.filter((lot) => lot.id !== lotId))
      setReviewMessage(approved ? 'Đã duyệt bãi thành công.' : 'Đã từ chối bãi.')
    } catch {
      setReviewMessage('Không thể cập nhật trạng thái bãi.')
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (authMode === 'login') {
        setUser(await login(email, password))
      } else {
        await registerUser({ full_name: fullName, phone, email, password }, authMode === 'manager')
        setAuthMode('login')
        setError('Đăng ký thành công. Hãy đăng nhập để tiếp tục.')
      }
    } catch {
      setError('Email hoặc mật khẩu không chính xác.')
    } finally {
      setLoading(false)
    }
  }

  async function submitLot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLotMessage('')
    try {
      await createParkingLot({ name: lotName, address: lotAddress, district: lotDistrict, total_slots: Number(lotSlots) })
      setLotMessage('Đã gửi đăng ký bãi. Vui lòng chờ ADMIN duyệt.')
      setLotFormOpen(false)
      setLotName('')
      setLotAddress('')
      setLotSlots('')
    } catch {
      setLotMessage('Không thể gửi đăng ký bãi. Vui lòng kiểm tra thông tin.')
    }
  }

  function handleLogout() {
    logout()
    setUser(null)
    setPassword('')
  }

  function openBooking(lot: ParkingLot) {
    setSelectedLot(lot)
    setBookingError('')
    setBookingSuccess(null)
    setGuestPhone(user?.phone ?? '')
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedLot) return
    setBookingError('')
    setBooking(true)
    try {
      const result = await createReservation({
        parking_lot_id: selectedLot.id,
        start_time: new Date(startTime).toISOString(),
        end_time: new Date(endTime).toISOString(),
        license_plate: licensePlate,
        guest_phone: guestPhone,
      })
      setBookingSuccess(result)
      setSelectedLot(null)
    } catch {
      setBookingError('Không thể đặt chỗ. Kiểm tra điểm uy tín, thời gian và số chỗ trống.')
    } finally {
      setBooking(false)
    }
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
            {user.role === 'MANAGER' && <button className="book-button" type="button" onClick={() => setLotFormOpen(true)}>Đăng ký bãi</button>}
            <button className="secondary-button compact" type="button" onClick={handleLogout}>Đăng xuất</button>
          </div>
        </header>
        {lotMessage && <p className="success-message">{lotMessage}</p>}
        {dashboard && (
          <section className="role-dashboard">
            <div className="section-heading">
              <div><p className="eyebrow">{user.role === 'ADMIN' ? 'ADMIN OVERVIEW' : 'MY PARKING LOTS'}</p><h2>Tổng quan vận hành</h2></div>
            </div>
            <div className="metric-grid">
              <div><strong>{dashboard.parking_lot_count}</strong><span>Bãi đã duyệt</span></div>
              <div><strong>{dashboard.available_slots}</strong><span>Chỗ còn trống</span></div>
              <div><strong>{dashboard.occupied_slots}</strong><span>Đang sử dụng</span></div>
              <div><strong>{dashboard.completed_revenue.toLocaleString('vi-VN')} đ</strong><span>Doanh thu</span></div>
            </div>
            {user.role === 'ADMIN' && 'pending_parking_lot_count' in dashboard && (
              <p className="dashboard-note">Đang chờ duyệt: {dashboard.pending_parking_lot_count} bãi · Người dùng: {dashboard.user_count}</p>
            )}
            {user.role === 'MANAGER' && <div className="manager-reservations"><h3>Xe và đơn tại bãi</h3>{managerReservations.length === 0 ? <p className="state-message">Chưa có reservation.</p> : managerReservations.slice(0, 5).map((reservation) => <div className="manager-row" key={reservation.id}><span>{reservation.license_plate}</span><span>{reservation.booking_type}</span><strong>{reservation.status}</strong></div>)}</div>}
          </section>
        )}
        {user.role === 'ADMIN' && (
          <section className="review-section">
            <div className="section-heading"><div><p className="eyebrow">ADMIN REVIEW</p><h2>Bãi chờ duyệt</h2></div><span>{reviewLots.filter((lot) => lot.status === 'PENDING').length} bãi</span></div>
            {reviewMessage && <p className="success-message">{reviewMessage}</p>}
            {reviewLots.filter((lot) => lot.status === 'PENDING').map((lot) => (
              <article className="review-row" key={lot.id}>
                <div><strong>{lot.name}</strong><span>{lot.district} · {lot.address} · {lot.total_slots} chỗ</span></div>
                <div className="review-actions"><button className="book-button" type="button" onClick={() => reviewLot(lot.id, true)}>Duyệt</button><button className="reject-button" type="button" onClick={() => reviewLot(lot.id, false)}>Từ chối</button></div>
              </article>
            ))}
          </section>
        )}
        {lotFormOpen && (
          <div className="modal-backdrop" role="presentation">
            <form className="booking-modal" onSubmit={submitLot}>
              <div className="modal-heading"><div><p className="eyebrow">PARKING REGISTRATION</p><h2>Đăng ký bãi mới</h2></div><button className="close-button" type="button" onClick={() => setLotFormOpen(false)} aria-label="Đóng">×</button></div>
              <label>Tên bãi<input value={lotName} onChange={(event) => setLotName(event.target.value)} required /></label>
              <label>Địa chỉ<input value={lotAddress} onChange={(event) => setLotAddress(event.target.value)} required /></label>
              <label>Khu vực<select value={lotDistrict} onChange={(event) => setLotDistrict(event.target.value)}><option>Hai Chau</option><option>Thanh Khe</option><option>Son Tra</option><option>Ngu Hanh Son</option><option>Lien Chieu</option><option>Cam Le</option><option>Hoa Vang</option></select></label>
              <label>Tổng số chỗ<input type="number" min="1" value={lotSlots} onChange={(event) => setLotSlots(event.target.value)} required /></label>
              <button className="primary-button" type="submit">Gửi đăng ký</button>
            </form>
          </div>
        )}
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
                <div className="card-actions">
                  <a className="map-link" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noreferrer">
                    Mở Google Maps <span aria-hidden="true">↗</span>
                  </a>
                  {user.role === 'DRIVER' && lot.available_slots > 0 && (
                    <button className="book-button" type="button" onClick={() => openBooking(lot)}>Đặt chỗ</button>
                  )}
                </div>
              </article>
            )
          })}
        </section>
        {user.role === 'DRIVER' && (
          <section className="history-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR BOOKINGS</p>
                <h2>Lịch sử đặt chỗ</h2>
              </div>
              <span>{reservations.length} đơn</span>
            </div>
            {reservations.length === 0 ? (
              <p className="state-message">Bạn chưa có đơn đặt chỗ nào.</p>
            ) : (
              <div className="history-list">
                {reservations.map((reservation) => (
                  <article className="history-row" key={reservation.id}>
                    <div>
                      <strong>Mã {reservation.booking_code}</strong>
                      <span>{reservation.license_plate} · {reservation.guest_phone}</span>
                    </div>
                    <div className="history-status">
                      <span className={`status-pill status-${reservation.status.toLowerCase()}`}>{reservation.status}</span>
                      <span>{Number(reservation.total_price).toLocaleString('vi-VN')} đ</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {bookingError && <p className="error-message page-error">{bookingError}</p>}
        {bookingSuccess && (
          <section className="booking-success">
            <p className="eyebrow">ĐẶT CHỖ THÀNH CÔNG</p>
            <h2>Mã của bạn: {bookingSuccess.booking_code}</h2>
            <p>Hệ thống đã gửi mã đặt chỗ vào email tài khoản.</p>
          </section>
        )}
        {selectedLot && (
          <div className="modal-backdrop" role="presentation">
            <form className="booking-modal" onSubmit={submitBooking}>
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">ONLINE BOOKING</p>
                  <h2>{selectedLot.name}</h2>
                </div>
                <button className="close-button" type="button" onClick={() => setSelectedLot(null)} aria-label="Đóng">×</button>
              </div>
              <label>
                Bắt đầu
                <input type="datetime-local" value={startTime} onChange={(event) => setStartTime(event.target.value)} required />
              </label>
              <label>
                Kết thúc
                <input type="datetime-local" value={endTime} onChange={(event) => setEndTime(event.target.value)} required />
              </label>
              <label>
                Biển số xe
                <input value={licensePlate} onChange={(event) => setLicensePlate(event.target.value)} placeholder="30A-12345" required />
              </label>
              <label>
                Số điện thoại check-in
                <input value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} placeholder="0900000000" required />
              </label>
              <p className="booking-note">Chỗ được giữ trong 15 phút. Mã đặt chỗ sẽ gửi qua email.</p>
              <button className="primary-button" type="submit" disabled={booking}>
                {booking ? 'Đang đặt chỗ...' : 'Xác nhận đặt chỗ'}
              </button>
            </form>
          </div>
        )}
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
        <p className="eyebrow">SMART PARKING ACCOUNT</p>
        <div className="auth-tabs"><button className={authMode === 'login' ? 'active' : ''} type="button" onClick={() => setAuthMode('login')}>Đăng nhập</button><button className={authMode === 'driver' ? 'active' : ''} type="button" onClick={() => setAuthMode('driver')}>Tài xế</button><button className={authMode === 'manager' ? 'active' : ''} type="button" onClick={() => setAuthMode('manager')}>Chủ bãi</button></div>
        <h2>{authMode === 'login' ? 'Đăng nhập' : authMode === 'manager' ? 'Đăng ký chủ bãi' : 'Đăng ký tài xế'}</h2>
        <p className="panel-copy">{authMode === 'login' ? 'Dùng email tài khoản của bạn để tiếp tục.' : 'Tạo tài khoản để bắt đầu sử dụng Smart Parking.'}</p>
        <form onSubmit={handleSubmit}>
          {authMode !== 'login' && <>
            <label>Họ và tên<input value={fullName} onChange={(event) => setFullName(event.target.value)} required /></label>
            <label>Số điện thoại<input value={phone} onChange={(event) => setPhone(event.target.value)} required /></label>
          </>}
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
