import { useEffect, useState, type FormEvent } from 'react'
import api, { checkoutReservation, createParkingLot, createReservation, createWalkInReservation, deleteAdminDriver, deleteParkingLot, gateCheckInReservation, getAdminDashboard, getAdminDrivers, getCheckoutQuote, getManagerDashboard, getManagerReservations, getManageableLots, getMyReservations, getParkingLots, getReservationPayment, login, logout, managerCheckInReservation, registerUser, reviewParkingLot, setAdminDriverActive, updateAdminDriver, updateParkingLot, type AdminDashboard, type ManagerDashboard, type ParkingLot, type Payment, type Reservation, type User } from './api/client'
import './App.css'
import { LocationPicker, ParkingMap } from './components/DaNangMap'
import type { LatLngTuple } from 'leaflet'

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
  const [lotPosition, setLotPosition] = useState<LatLngTuple | null>(null)
  const [lotMessage, setLotMessage] = useState('')
  const [dashboard, setDashboard] = useState<ManagerDashboard | AdminDashboard | null>(null)
  const [adminLots, setAdminLots] = useState<ParkingLot[]>([])
  const [adminDrivers, setAdminDrivers] = useState<User[]>([])
  const [adminMessage, setAdminMessage] = useState('')
  const [editingAdminLot, setEditingAdminLot] = useState<ParkingLot | null>(null)
  const [editingDriver, setEditingDriver] = useState<User | null>(null)
  const [managerReservations, setManagerReservations] = useState<Reservation[]>([])
  const [managerLots, setManagerLots] = useState<ParkingLot[]>([])
  const [walkInLotId, setWalkInLotId] = useState('')
  const [walkInLicense, setWalkInLicense] = useState('')
  const [walkInPhone, setWalkInPhone] = useState('')
  const [gateCode, setGateCode] = useState('')
  const [gateGuestPhone, setGateGuestPhone] = useState('')
  const [gateLicense, setGateLicense] = useState('')
  const [managerMessage, setManagerMessage] = useState('')
  const [checkoutReservationId, setCheckoutReservationId] = useState<number | null>(null)
  const [checkoutMethod, setCheckoutMethod] = useState<'CASH' | 'BANK_TRANSFER'>('CASH')
  const [checkoutQuote, setCheckoutQuote] = useState<number | null>(null)
  const [paymentDetails, setPaymentDetails] = useState<Payment | null>(null)
  const [reviewLots, setReviewLots] = useState<ParkingLot[]>([])
  const [reviewMessage, setReviewMessage] = useState('')
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('smart_parking_token')
    if (!token) {
      setAuthReady(true)
      return
    }

    api.get<User>('/users/me')
      .then((response) => {
        setUser(response.data)
      })
      .catch(() => {
        logout()
      })
      .finally(() => {
        setAuthReady(true)
      })
  }, [])

  useEffect(() => {
    if (!user || user.role !== 'DRIVER') return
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
      Promise.all([getAdminDashboard(), getManageableLots(), getAdminDrivers()])
        .then(([summary, lots, drivers]) => {
          setDashboard(summary)
          setReviewLots(lots)
          setAdminLots(lots)
          setAdminDrivers(drivers)
        })
        .catch(() => setDashboard(null))
    } else {
      Promise.all([getManagerDashboard(), getManagerReservations(), getManageableLots()])
        .then(([summary, reservations, lots]) => {
          setDashboard(summary)
          setManagerReservations(reservations)
          setManagerLots(lots)
        })
        .catch(() => {
          setDashboard(null)
          setManagerReservations([])
          setManagerLots([])
        })
    }
  }, [user, bookingSuccess])

  async function reviewLot(lotId: number, approved: boolean) {
    try {
      const updatedLot = await reviewParkingLot(lotId, approved)
      setReviewLots((lots) => lots.filter((lot) => lot.id !== lotId))
      setAdminLots((lots) => lots.map((lot) => lot.id === lotId ? updatedLot : lot))
      setReviewMessage(approved ? 'Đã duyệt bãi thành công.' : 'Đã từ chối bãi.')
    } catch {
      setReviewMessage('Không thể cập nhật trạng thái bãi.')
    }
  }

  async function saveAdminLot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingAdminLot) return
    try {
      const updatedLot = await updateParkingLot(editingAdminLot)
      setAdminLots((lots) => lots.map((lot) => lot.id === updatedLot.id ? updatedLot : lot))
      setReviewLots((lots) => lots.map((lot) => lot.id === updatedLot.id ? updatedLot : lot))
      setEditingAdminLot(null)
      setAdminMessage('Đã cập nhật bãi xe.')
    } catch {
      setAdminMessage('Không thể cập nhật bãi xe. Hãy kiểm tra dữ liệu và số chỗ đang sử dụng.')
    }
  }

  async function removeAdminLot(lot: ParkingLot) {
    if (!window.confirm(`Xóa bãi "${lot.name}"? Bãi có lịch sử đặt chỗ sẽ không thể xóa.`)) return
    try {
      await deleteParkingLot(lot.id)
      setAdminLots((lots) => lots.filter((item) => item.id !== lot.id))
      setReviewLots((lots) => lots.filter((item) => item.id !== lot.id))
      setAdminMessage('Đã xóa bãi xe.')
    } catch {
      setAdminMessage('Không thể xóa bãi có lịch sử đặt chỗ.')
    }
  }

  async function saveAdminDriver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingDriver) return
    try {
      const updatedDriver = await updateAdminDriver(editingDriver.id, {
        full_name: editingDriver.full_name,
        email: editingDriver.email,
        phone: editingDriver.phone,
      })
      setAdminDrivers((drivers) => drivers.map((driver) => driver.id === updatedDriver.id ? updatedDriver : driver))
      setEditingDriver(null)
      setAdminMessage('Đã cập nhật thông tin tài xế.')
    } catch {
      setAdminMessage('Không thể cập nhật. Email hoặc số điện thoại có thể đã được sử dụng.')
    }
  }

  async function removeAdminDriver(driver: User) {
    if (!window.confirm(`Xóa tài xế "${driver.full_name}"? Tài xế có lịch sử sẽ không thể xóa.`)) return
    try {
      await deleteAdminDriver(driver.id)
      setAdminDrivers((drivers) => drivers.filter((item) => item.id !== driver.id))
      setAdminMessage('Đã xóa tài khoản tài xế.')
    } catch {
      setAdminMessage('Không thể xóa tài xế có lịch sử đặt chỗ hoặc thao tác.')
    }
  }

  async function toggleAdminDriver(driver: User) {
    try {
      const updatedDriver = await setAdminDriverActive(driver.id, !driver.is_active)
      setAdminDrivers((drivers) => drivers.map((item) => item.id === updatedDriver.id ? updatedDriver : item))
      setAdminMessage(updatedDriver.is_active ? 'Đã mở khóa tài khoản tài xế.' : 'Đã khóa tài khoản tài xế.')
    } catch {
      setAdminMessage('Không thể thay đổi trạng thái tài khoản tài xế.')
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
    if (!lotPosition) return
    setLotMessage('')
    try {
      await createParkingLot({ name: lotName, address: lotAddress, district: lotDistrict, total_slots: Number(lotSlots), latitude: lotPosition[0], longitude: lotPosition[1] })
      setLotMessage('Đã gửi đăng ký bãi. Vui lòng chờ ADMIN duyệt.')
      setLotFormOpen(false)
      setLotName('')
      setLotAddress('')
      setLotSlots('')
      setLotPosition(null)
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

  async function submitWalkInReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setManagerMessage('')
    try {
      await createWalkInReservation({
        parking_lot_id: Number(walkInLotId),
        license_plate: walkInLicense,
        guest_phone: walkInPhone || undefined,
      })
      setManagerMessage('Đã tạo đơn walk-in thành công.')
      setWalkInLotId('')
      setWalkInLicense('')
      setWalkInPhone('')
      setBookingSuccess(null)
      if (user?.role === 'MANAGER') {
        const [summary, reservations, lots] = await Promise.all([getManagerDashboard(), getManagerReservations(), getManageableLots()])
        setDashboard(summary)
        setManagerReservations(reservations)
        setManagerLots(lots)
      }
    } catch {
      setManagerMessage('Không thể tạo đơn walk-in. Vui lòng kiểm tra thông tin.')
    }
  }

  async function submitGateCheckIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setManagerMessage('')
    try {
      await gateCheckInReservation({
        booking_code: gateCode,
        guest_phone: gateGuestPhone,
        license_plate: gateLicense,
      })
      setManagerMessage('Xe đã check-in thành công qua cổng.')
      setGateCode('')
      setGateGuestPhone('')
      setGateLicense('')
      const [summary, reservations, lots] = await Promise.all([getManagerDashboard(), getManagerReservations(), getManageableLots()])
      setDashboard(summary)
      setManagerReservations(reservations)
      setManagerLots(lots)
    } catch {
      setManagerMessage('Không thể check-in qua cổng. Vui lòng kiểm tra mã đặt chỗ và thông tin xe.')
    }
  }

  async function handleManagerCheckIn(reservationId: number) {
    try {
      await managerCheckInReservation(reservationId)
      setManagerMessage('Đã check-in đơn thành công.')
      const [summary, reservations, lots] = await Promise.all([getManagerDashboard(), getManagerReservations(), getManageableLots()])
      setDashboard(summary)
      setManagerReservations(reservations)
      setManagerLots(lots)
    } catch {
      setManagerMessage('Không thể check-in đơn này.')
    }
  }

  async function submitCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (checkoutReservationId === null || checkoutQuote === null) return
    try {
      await checkoutReservation(checkoutReservationId, {
        payment_method: checkoutMethod,
        amount: checkoutQuote,
      })
      setManagerMessage('Thanh toán và checkout thành công.')
      setCheckoutReservationId(null)
      setCheckoutQuote(null)
      const [summary, reservations, lots] = await Promise.all([getManagerDashboard(), getManagerReservations(), getManageableLots()])
      setDashboard(summary)
      setManagerReservations(reservations)
      setManagerLots(lots)
    } catch {
      setManagerMessage('Không thể hoàn tất checkout. Hãy đóng và mở lại thanh toán để tải báo giá mới.')
    }
  }

  async function openCheckout(reservationId: number) {
    setCheckoutReservationId(reservationId)
    setCheckoutQuote(null)
    try {
      const quote = await getCheckoutQuote(reservationId)
      setCheckoutQuote(quote.amount)
    } catch {
      setCheckoutReservationId(null)
      setManagerMessage('Không thể tính tiền cho đơn này.')
    }
  }

  async function viewPayment(reservationId: number) {
    try {
      const payment = await getReservationPayment(reservationId)
      setPaymentDetails(payment)
    } catch {
      setPaymentDetails(null)
      setManagerMessage('Chưa có thông tin thanh toán cho đơn này.')
    }
  }

  if (!authReady) {
    return (
      <main className="login-layout">
        <section className="login-intro">
          <div className="brand-mark">SP</div>
          <p className="eyebrow">DA NANG · SMART PARKING</p>
          <h1>Đang kiểm tra đăng nhập...</h1>
        </section>
      </main>
    )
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
        {user.role !== 'DRIVER' && dashboard && (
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
        {user.role === 'MANAGER' && (
          <section className="manager-ops">
            <div className="section-heading">
              <div>
                <p className="eyebrow">MANAGER OPERATIONS</p>
                <h2>Quản lý bãi</h2>
              </div>
            </div>
            {managerMessage && <p className="success-message">{managerMessage}</p>}
            <div className="manager-op-grid">
              <form className="panel-box" onSubmit={submitWalkInReservation}>
                <h3>Xe vào bãi (Walk-in)</h3>
                <label>
                  Bãi đỗ
                  <select value={walkInLotId} onChange={(event) => setWalkInLotId(event.target.value)} required>
                    <option value="">Chọn bãi của bạn</option>
                    {managerLots.map((lot) => (
                      <option key={lot.id} value={lot.id}>{lot.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Biển số xe
                  <input value={walkInLicense} onChange={(event) => setWalkInLicense(event.target.value)} required />
                </label>
                <label>
                  Số điện thoại khách
                  <input value={walkInPhone} onChange={(event) => setWalkInPhone(event.target.value)} placeholder="0900000000" />
                </label>
                <button className="primary-button" type="submit">Tạo đơn walk-in</button>
              </form>

              <form className="panel-box" onSubmit={submitGateCheckIn}>
                <h3>Check-in qua cổng</h3>
                <label>
                  Mã đặt chỗ
                  <input value={gateCode} onChange={(event) => setGateCode(event.target.value.toUpperCase())} maxLength={4} required />
                </label>
                <label>
                  Số điện thoại
                  <input value={gateGuestPhone} onChange={(event) => setGateGuestPhone(event.target.value)} required />
                </label>
                <label>
                  Biển số xe
                  <input value={gateLicense} onChange={(event) => setGateLicense(event.target.value)} required />
                </label>
                <button className="primary-button" type="submit">Check-in</button>
              </form>
            </div>

            <div className="manager-table">
              <div className="manager-row manager-head">
                <span>Mã</span>
                <span>Biển số</span>
                <span>Trạng thái</span>
                <span>Khách</span>
                <span>Hành động</span>
              </div>
              {managerReservations.length === 0 ? (
                <p className="state-message">Chưa có đơn nào trong bãi của bạn.</p>
              ) : (
                managerReservations.map((reservation) => (
                  <div className="manager-row manager-data" key={reservation.id}>
                    <span>{reservation.booking_code}</span>
                    <span>{reservation.license_plate}</span>
                    <span className={`status-pill status-${reservation.status.toLowerCase()}`}>{reservation.status}</span>
                    <span>{reservation.guest_phone}</span>
                    <div className="manager-action-stack">
                      {reservation.status === 'HOLDING' && (
                        <button className="mini-button" type="button" onClick={() => handleManagerCheckIn(reservation.id)}>Check-in</button>
                      )}
                      {reservation.status === 'CHECKED_IN' && (
                        <button className="mini-button" type="button" onClick={() => openCheckout(reservation.id)}>Thanh toán</button>
                      )}
                      <button className="mini-button secondary" type="button" onClick={() => viewPayment(reservation.id)}>Xem thanh toán</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {paymentDetails && (
              <div className="payment-panel">
                <h3>Thanh toán</h3>
                <p>Số tiền: {Number(paymentDetails.amount).toLocaleString('vi-VN')} đ</p>
                <p>Phương thức: {paymentDetails.payment_method}</p>
              </div>
            )}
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
        {user.role === 'ADMIN' && (
          <section className="review-section">
            <div className="section-heading">
              <div><p className="eyebrow">ADMIN MANAGEMENT</p><h2>Quản lý bãi xe</h2></div>
              <span>{adminLots.length} bãi</span>
            </div>
            {adminMessage && <p className="success-message">{adminMessage}</p>}
            {adminLots.length === 0 ? (
              <p className="state-message">Chưa có bãi xe.</p>
            ) : adminLots.map((lot) => (
              <article className="review-row" key={lot.id}>
                <div>
                  <strong>{lot.name}</strong>
                  <span>{lot.district} · {lot.address} · {lot.available_slots}/{lot.total_slots} chỗ · {lot.status}</span>
                </div>
                <div className="review-actions">
                  <button className="mini-button" type="button" onClick={() => setEditingAdminLot({ ...lot })}>Sửa</button>
                  <button className="reject-button" type="button" onClick={() => removeAdminLot(lot)}>Xóa</button>
                </div>
              </article>
            ))}

            <div className="section-heading admin-subheading">
              <div><p className="eyebrow">DRIVER ACCOUNTS</p><h2>Quản lý tài xế</h2></div>
              <span>{adminDrivers.length} tài xế</span>
            </div>
            {adminDrivers.length === 0 ? (
              <p className="state-message">Chưa có tài khoản tài xế.</p>
            ) : adminDrivers.map((driver) => (
              <article className="review-row" key={driver.id}>
                <div>
                  <strong>{driver.full_name}</strong>
                  <span>{driver.email} · {driver.phone ?? 'Chưa có số điện thoại'} · {driver.reputation_score} điểm · {driver.is_active ? 'Đang hoạt động' : 'Đã khóa'}</span>
                </div>
                <div className="review-actions">
                  <button className="mini-button" type="button" onClick={() => setEditingDriver({ ...driver })}>Sửa</button>
                  <button className={driver.is_active ? 'reject-button' : 'mini-button'} type="button" onClick={() => toggleAdminDriver(driver)}>{driver.is_active ? 'Khóa tài khoản' : 'Mở khóa'}</button>
                  <button className="reject-button" type="button" onClick={() => removeAdminDriver(driver)}>Xóa</button>
                </div>
              </article>
            ))}
          </section>
        )}
        {editingAdminLot && (
          <div className="modal-backdrop" role="presentation">
            <form className="booking-modal" onSubmit={saveAdminLot}>
              <div className="modal-heading">
                <div><p className="eyebrow">EDIT PARKING LOT</p><h2>Sửa thông tin bãi</h2></div>
                <button className="close-button" type="button" onClick={() => setEditingAdminLot(null)} aria-label="Đóng">×</button>
              </div>
              <label>Tên bãi<input value={editingAdminLot.name} onChange={(event) => setEditingAdminLot((lot) => lot ? { ...lot, name: event.target.value } : lot)} required /></label>
              <label>Địa chỉ<input value={editingAdminLot.address} onChange={(event) => setEditingAdminLot((lot) => lot ? { ...lot, address: event.target.value } : lot)} required /></label>
              <label>Khu vực<input value={editingAdminLot.district ?? ''} onChange={(event) => setEditingAdminLot((lot) => lot ? { ...lot, district: event.target.value } : lot)} required /></label>
              <label>Tổng số chỗ<input type="number" min="0" value={editingAdminLot.total_slots} onChange={(event) => setEditingAdminLot((lot) => lot ? { ...lot, total_slots: Number(event.target.value) } : lot)} required /></label>
              <button className="primary-button" type="submit">Lưu thay đổi</button>
            </form>
          </div>
        )}
        {editingDriver && (
          <div className="modal-backdrop" role="presentation">
            <form className="booking-modal" onSubmit={saveAdminDriver}>
              <div className="modal-heading">
                <div><p className="eyebrow">EDIT DRIVER</p><h2>Sửa thông tin tài xế</h2></div>
                <button className="close-button" type="button" onClick={() => setEditingDriver(null)} aria-label="Đóng">×</button>
              </div>
              <label>Họ tên<input value={editingDriver.full_name} onChange={(event) => setEditingDriver((driver) => driver ? { ...driver, full_name: event.target.value } : driver)} required /></label>
              <label>Email<input type="email" value={editingDriver.email} onChange={(event) => setEditingDriver((driver) => driver ? { ...driver, email: event.target.value } : driver)} required /></label>
              <label>Số điện thoại<input value={editingDriver.phone ?? ''} onChange={(event) => setEditingDriver((driver) => driver ? { ...driver, phone: event.target.value || null } : driver)} /></label>
              <button className="primary-button" type="submit">Lưu thay đổi</button>
            </form>
          </div>
        )}
        {lotFormOpen && (
          <div className="modal-backdrop" role="presentation">
            <form className="booking-modal" onSubmit={submitLot}>
              <div className="modal-heading"><div><p className="eyebrow">PARKING REGISTRATION</p><h2>Đăng ký bãi mới</h2></div><button className="close-button" type="button" onClick={() => setLotFormOpen(false)} aria-label="Đóng">×</button></div>
              <label>Tên bãi<input value={lotName} onChange={(event) => setLotName(event.target.value)} required /></label>
              <label>Địa chỉ<input value={lotAddress} onChange={(event) => setLotAddress(event.target.value)} required /></label>
              <label>Khu vực<select value={lotDistrict} onChange={(event) => setLotDistrict(event.target.value)}><option>Hai Chau</option><option>Thanh Khe</option><option>Son Tra</option><option>Ngu Hanh Son</option><option>Lien Chieu</option><option>Cam Le</option><option>Hoa Vang</option></select></label>
              <label>Tổng số chỗ<input type="number" min="1" value={lotSlots} onChange={(event) => setLotSlots(event.target.value)} required /></label>
              <LocationPicker value={lotPosition} onChange={setLotPosition} />
              <button className="primary-button" type="submit" disabled={!lotPosition}>Gửi đăng ký</button>
            </form>
          </div>
        )}
        {user.role === 'DRIVER' && <>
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
          <ParkingMap lots={parkingLots} onBook={openBooking} />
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
                    {lot.available_slots > 0 && (
                      <button className="book-button" type="button" onClick={() => openBooking(lot)}>Đặt chỗ</button>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        </>}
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
                Biển số xe
                <input value={licensePlate} onChange={(event) => setLicensePlate(event.target.value)} placeholder="30A-12345" required />
              </label>
              <label>
                Số điện thoại check-in
                <input value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} placeholder="0900000000" required />
              </label>
              <p className="booking-note">Phí được tính từ lúc đặt chỗ đến khi checkout, tối thiểu 1 giờ. Chỗ được giữ trong 15 phút.</p>
              <button className="primary-button" type="submit" disabled={booking}>
                {booking ? 'Đang đặt chỗ...' : 'Xác nhận đặt chỗ'}
              </button>
            </form>
          </div>
        )}

        {checkoutReservationId !== null && (
          <div className="modal-backdrop" role="presentation">
            <form className="booking-modal" onSubmit={submitCheckout}>
              <div className="modal-heading">
                <div>
                  <p className="eyebrow">CHECKOUT</p>
                  <h2>Thanh toán xe</h2>
                </div>
                <button className="close-button" type="button" onClick={() => { setCheckoutReservationId(null); setCheckoutQuote(null) }} aria-label="Đóng">×</button>
              </div>
              <p className="payment-amount">Số tiền cần thu: <strong>{checkoutQuote === null ? 'Đang tính...' : `${checkoutQuote.toLocaleString('vi-VN')} đ`}</strong></p>
              <label>
                Phương thức thanh toán
                <select value={checkoutMethod} onChange={(event) => setCheckoutMethod(event.target.value as 'CASH' | 'BANK_TRANSFER')}>
                  <option value="CASH">Tiền mặt</option>
                  <option value="BANK_TRANSFER">Chuyển khoản</option>
                </select>
              </label>
              <button className="primary-button" type="submit" disabled={checkoutQuote === null}>Xác nhận đã nhận tiền</button>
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
          Tìm bãi, giữ chỗ trước và đến đúng nơi mà không phải vòng xe tìm chỗ.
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
