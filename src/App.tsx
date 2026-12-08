import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import api, { checkoutReservation, createParkingLot, createReservation, createWalkInReservation, deleteAdminDriver, deleteParkingLot, gateCheckInReservation, getAdminDashboard, getAdminDrivers, getCheckoutQuote, getDriverReputationHistory, getManagerDashboard, getManagerReservations, getManageableLots, getMyReservations, getParkingLots, getReservationPayment, login, logout, managerCheckInReservation, registerUser, reviewParkingLot, setAdminDriverActive, setParkingLotBanned, setParkingLotOperational, updateAdminDriver, updateParkingLot, type AdminDashboard, type ManagerDashboard, type ParkingLot, type Payment, type ReputationChange, type Reservation, type User } from './api/client'
import './App.css'
import { LocationPicker, ParkingMap } from './components/DaNangMap'
import { createParkingLotManagerRequest, getParkingLotManagerRequests, resolveParkingLotManagerRequest, type ParkingLotManagerRequest } from './api/client'
import type { LatLngTuple } from 'leaflet'
import { getRemainingSeconds, getReservationTime } from './reservationTime'

const RESERVATION_STATUS_LABEL: Record<Reservation['status'], string> = {
  HOLDING: 'Đã đặt chỗ - chờ check-in',
  CHECKED_IN: 'Đang gửi xe',
  COMPLETED: 'Đã hoàn tất',
  EXPIRED: 'Đã hết hạn',
}

function getUtcTime(value: string) {
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
  return Date.parse(hasTimezone ? value : `${value}Z`)
}

function CheckInCountdown({ createdAt }: { createdAt: string }) {
  const [remainingSeconds, setRemainingSeconds] = useState(() => getRemainingSeconds(createdAt, Date.now()))

  useEffect(() => {
    const updateCountdown = () => setRemainingSeconds(getRemainingSeconds(createdAt, Date.now()))
    updateCountdown()
    const intervalId = window.setInterval(updateCountdown, 1000)
    return () => window.clearInterval(intervalId)
  }, [createdAt])

  if (!Number.isFinite(remainingSeconds)) return <p className="check-in-countdown expired-countdown">Không thể xác định thời gian giữ chỗ.</p>
  if (remainingSeconds === 0) return <p className="check-in-countdown expired-countdown">Đang cập nhật trạng thái đơn...</p>
  const minutes = Math.floor(remainingSeconds / 60).toString().padStart(2, '0')
  const seconds = (remainingSeconds % 60).toString().padStart(2, '0')
  return <p className="check-in-countdown">Vui lòng check-in trong <strong>{minutes}:{seconds}</strong></p>
}

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [registerRole, setRegisterRole] = useState<'driver' | 'manager'>('driver')
  const [driverPage, setDriverPage] = useState<'parking' | 'my-spots' | 'history' | 'reputation'>('parking')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [district, setDistrict] = useState('')
  const [parkingSearch, setParkingSearch] = useState('')
  const [onlyAvailable, setOnlyAvailable] = useState(false)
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
  const [reputationScore, setReputationScore] = useState<number | null>(null)
  const [reputationHistory, setReputationHistory] = useState<ReputationChange[]>([])
  const [managerPage, setManagerPage] = useState<'overview' | 'manage' | 'register'>('overview')
  const [adminPage, setAdminPage] = useState<'overview' | 'review' | 'lots' | 'drivers'>('overview')
  const [managerManageSection, setManagerManageSection] = useState<'lots' | 'access' | 'payments'>('lots')
  const [lotName, setLotName] = useState('')
  const [lotAddress, setLotAddress] = useState('')
  const [lotDistrict, setLotDistrict] = useState('Hai Chau')
  const [lotSlots, setLotSlots] = useState('')
  const [lotHourlyRate, setLotHourlyRate] = useState('20000')
  const [lotPosition, setLotPosition] = useState<LatLngTuple | null>(null)
  const [lotMessage, setLotMessage] = useState('')
  const [editingManagerLot, setEditingManagerLot] = useState<ParkingLot | null>(null)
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
  const [lotManagerRequests, setLotManagerRequests] = useState<ParkingLotManagerRequest[]>([])
  const [authReady, setAuthReady] = useState(false)

  const normalizedParkingSearch = parkingSearch.trim().toLocaleLowerCase('vi')
  const visibleParkingLots = parkingLots.filter((lot) => {
    const matchesSearch = !normalizedParkingSearch || `${lot.name} ${lot.address} ${lot.district ?? ''}`.toLocaleLowerCase('vi').includes(normalizedParkingSearch)
    return matchesSearch && (!onlyAvailable || lot.available_slots > 0)
  })
  const activeReservations = reservations.filter((reservation) => reservation.status === 'HOLDING' || reservation.status === 'CHECKED_IN')
  const reservationHistory = reservations.filter((reservation) => reservation.status === 'COMPLETED' || reservation.status === 'EXPIRED')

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
    const refreshReservations = () => getMyReservations().then(setReservations).catch(() => setReservations([]))
    refreshReservations()
    const intervalId = window.setInterval(refreshReservations, 15000)
    return () => window.clearInterval(intervalId)
  }, [user, bookingSuccess])

  useEffect(() => {
    if (!user || user.role !== 'DRIVER') return
    const refreshReputation = () => getDriverReputationHistory().then((result) => {
      setReputationScore(result.reputation_score)
      setReputationHistory(result.entries)
    }).catch(() => undefined)
    refreshReputation()
    const intervalId = window.setInterval(refreshReputation, 30000)
    return () => window.clearInterval(intervalId)
  }, [user])

  useEffect(() => {
    if (user?.role !== 'MANAGER') return
    const refreshManagerData = () => Promise.all([getManageableLots(), getParkingLotManagerRequests()])
      .then(([lots, requests]) => {
        setManagerLots(lots)
        setLotManagerRequests(requests)
      })
      .catch(() => undefined)
    const intervalId = window.setInterval(refreshManagerData, 30000)
    return () => window.clearInterval(intervalId)
  }, [user])

  useEffect(() => {
    if (user?.role !== 'ADMIN') return
    const refreshRequests = () => getParkingLotManagerRequests().then(setLotManagerRequests).catch(() => undefined)
    const intervalId = window.setInterval(refreshRequests, 15000)
    return () => window.clearInterval(intervalId)
  }, [user])

  useEffect(() => {
    if (!user || user.role === 'DRIVER') return
    if (user.role === 'ADMIN') {
      Promise.all([getAdminDashboard(), getManageableLots(), getAdminDrivers(), getParkingLotManagerRequests()])
        .then(([summary, lots, drivers, requests]) => {
          setDashboard(summary)
          setReviewLots(lots)
          setAdminLots(lots)
          setAdminDrivers(drivers)
          setLotManagerRequests(requests)
        })
        .catch(() => setDashboard(null))
    } else {
      Promise.all([getManagerDashboard(), getManagerReservations(), getManageableLots(), getParkingLotManagerRequests()])
        .then(([summary, reservations, lots, requests]) => {
          setDashboard(summary)
          setManagerReservations(reservations)
          setManagerLots(lots)
          setLotManagerRequests(requests)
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
      setReviewLots((lots) => lots.map((lot) => lot.id === updatedLot.id ? updatedLot : lot))
      setAdminLots((lots) => lots.map((lot) => lot.id === lotId ? updatedLot : lot))
      setReviewMessage(approved ? 'Đã duyệt bãi thành công.' : 'Đã từ chối bãi.')
    } catch {
      setReviewMessage('Không thể cập nhật trạng thái bãi.')
    }
  }

  async function sendLotManagerRequest(lotId: number, requestType: ParkingLotManagerRequest['request_type']) {
    const message = requestType === 'BAN_APPEAL'
      ? 'Đề nghị ADMIN xem xét kháng cáo và mở lại bãi.'
      : 'Đề nghị ADMIN xem xét hồ sơ đăng ký bãi.'
    try {
      const request = await createParkingLotManagerRequest(lotId, requestType, message)
      setLotManagerRequests((requests) => [request, ...requests.filter((item) => item.id !== request.id)])
      setManagerMessage(requestType === 'BAN_APPEAL' ? 'Đã gửi kháng cáo xin mở lại bãi cho ADMIN.' : 'Đã nhắc ADMIN duyệt bãi.')
    } catch (error) {
      setManagerMessage(axios.isAxiosError<{ detail?: string }>(error)
        ? error.response?.data?.detail ?? 'Không thể gửi yêu cầu.'
        : 'Không thể gửi yêu cầu.')
    }
  }

  async function resolveLotManagerRequest(requestId: number) {
    try {
      const updatedRequest = await resolveParkingLotManagerRequest(requestId)
      setLotManagerRequests((requests) => requests.map((request) => request.id === requestId ? updatedRequest : request))
      setReviewMessage('Đã đánh dấu yêu cầu là đã xử lý.')
    } catch {
      setReviewMessage('Không thể cập nhật yêu cầu.')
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

  async function toggleParkingBan(lot: ParkingLot) {
    const nextBannedState = !lot.is_banned
    const action = nextBannedState ? 'Cấm' : 'Bỏ cấm'
    if (!window.confirm(`${action} bãi "${lot.name}"? Chủ bãi sẽ nhận được thông báo trong hệ thống.`)) return
    try {
      const updatedLot = await setParkingLotBanned(lot.id, nextBannedState)
      setAdminLots((lots) => lots.map((item) => item.id === updatedLot.id ? updatedLot : item))
      setReviewLots((lots) => lots.map((item) => item.id === updatedLot.id ? updatedLot : item))
      setAdminMessage(nextBannedState ? 'Đã cấm bãi. Chủ bãi sẽ thấy thông báo trong dashboard.' : 'Đã bỏ cấm bãi.')
    } catch {
      setAdminMessage('Không thể thay đổi trạng thái cấm của bãi.')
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
        setBookingSuccess(null)
        setUser(await login(email, password))
      } else {
        await registerUser({ full_name: fullName, phone, email, password }, registerRole === 'manager')
        setAuthMode('login')
        setError('Đăng ký thành công. Hãy đăng nhập để tiếp tục.')
      }
    } catch {
      setError(authMode === 'login' ? 'Email hoặc mật khẩu không chính xác.' : 'Không thể tạo tài khoản. Hãy kiểm tra thông tin đăng ký.')
    } finally {
      setLoading(false)
    }
  }

  async function submitLot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!lotPosition) return
    setLotMessage('')
    try {
      const createdLot = await createParkingLot({ name: lotName, address: lotAddress, district: lotDistrict, total_slots: Number(lotSlots), hourly_rate: Number(lotHourlyRate), latitude: lotPosition[0], longitude: lotPosition[1] })
      setManagerLots((lots) => [createdLot, ...lots])
      setLotMessage('Đã gửi đăng ký bãi. Vui lòng chờ ADMIN duyệt.')
      setManagerPage('manage')
      setLotName('')
      setLotAddress('')
      setLotSlots('')
      setLotHourlyRate('20000')
      setLotPosition(null)
    } catch {
      setLotMessage('Không thể gửi đăng ký bãi. Vui lòng kiểm tra thông tin.')
    }
  }

  async function saveManagerLot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingManagerLot) return
    try {
      const updatedLot = await updateParkingLot(editingManagerLot)
      setManagerLots((lots) => lots.map((lot) => lot.id === updatedLot.id ? updatedLot : lot))
      setEditingManagerLot(null)
      setManagerMessage(updatedLot.status === 'PENDING'
        ? 'Đã lưu. Thay đổi địa chỉ/khu vực/số chỗ cần ADMIN duyệt lại; bãi tạm ẩn khỏi tài xế cho đến khi được duyệt.'
        : 'Đã cập nhật thông tin và giá bãi xe.')
    } catch {
      setManagerMessage('Không thể cập nhật bãi. Kiểm tra sức chứa và mức giá.')
    }
  }

  async function toggleManagerLotOperational(lot: ParkingLot) {
    const nextState = !lot.is_operational
    const action = nextState ? 'Mở lại kinh doanh' : 'Tạm ngưng kinh doanh'
    const detail = nextState ? '' : ' Đơn đang có vẫn được check-in/checkout; đơn mới sẽ bị chặn.'
    if (!window.confirm(`${action} bãi "${lot.name}"?${detail}`)) return
    try {
      const updatedLot = await setParkingLotOperational(lot.id, nextState)
      setManagerLots((lots) => lots.map((item) => item.id === updatedLot.id ? updatedLot : item))
      setManagerMessage(nextState ? 'Bãi đã mở lại kinh doanh.' : 'Bãi đã tạm ngưng; lịch sử và đơn hiện tại được giữ nguyên.')
    } catch {
      setManagerMessage('Không thể thay đổi trạng thái kinh doanh của bãi.')
    }
  }

  function handleLogout() {
    logout()
    setUser(null)
    setPassword('')
    setBookingSuccess(null)
    setDriverPage('parking')
    setManagerPage('overview')
    setAdminPage('overview')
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

  async function refreshManagerReservations() {
    setManagerMessage('')
    try {
      setManagerReservations(await getManagerReservations())
    } catch {
      setManagerMessage('Không thể tải danh sách đơn. Vui lòng thử làm mới.')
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
      <main className={user.role === 'DRIVER' && driverPage === 'parking' ? 'parking-page driver-page-layout' : 'parking-page'}>
        <header className="app-header">
          <div>
            <div className="brand-line"><span className="brand-mark small">SP</span><strong>Smart Parking</strong></div>
            <p className="eyebrow"></p>
          </div>
          <div className="header-actions">
            <span>{user.full_name}{user.role === 'DRIVER' ? ` · ${reputationScore ?? user.reputation_score} điểm` : ''}</span>
            <button className="secondary-button compact" type="button" onClick={handleLogout}>Đăng xuất</button>
          </div>
        </header>
        {user.role === 'DRIVER' && (
          <nav className="driver-nav" aria-label="Các trang tài xế">
            <button type="button" aria-current={driverPage === 'parking' ? 'page' : undefined} onClick={() => setDriverPage('parking')}>Bãi xe</button>
            <button type="button" aria-current={driverPage === 'my-spots' ? 'page' : undefined} onClick={() => setDriverPage('my-spots')}>Chỗ của tôi <span>{activeReservations.length}</span></button>
            <button type="button" aria-current={driverPage === 'history' ? 'page' : undefined} onClick={() => setDriverPage('history')}>Lịch sử <span>{reservationHistory.length}</span></button>
            <button type="button" aria-current={driverPage === 'reputation' ? 'page' : undefined} onClick={() => setDriverPage('reputation')}>Điểm uy tín</button>
          </nav>
        )}
        {user.role === 'MANAGER' && (
          <nav className="manager-nav" aria-label="Các trang chủ bãi">
            <button type="button" aria-current={managerPage === 'overview' ? 'page' : undefined} onClick={() => setManagerPage('overview')}>Tổng quan vận hành</button>
            <button type="button" aria-current={managerPage === 'manage' ? 'page' : undefined} onClick={() => { setManagerPage('manage'); if (managerManageSection === 'payments') void refreshManagerReservations() }}>Quản lý bãi</button>
            <button type="button" aria-current={managerPage === 'register' ? 'page' : undefined} onClick={() => setManagerPage('register')}>Đăng ký bãi</button>
          </nav>
        )}
        {user.role === 'ADMIN' && (
          <nav className="admin-nav" aria-label="Các trang quản trị">
            <button type="button" aria-current={adminPage === 'overview' ? 'page' : undefined} onClick={() => setAdminPage('overview')}>Tổng quan</button>
            <button type="button" aria-current={adminPage === 'review' ? 'page' : undefined} onClick={() => setAdminPage('review')}>Duyệt bãi <span>{lotManagerRequests.filter((request) => request.status === 'OPEN').length}</span></button>
            <button type="button" aria-current={adminPage === 'lots' ? 'page' : undefined} onClick={() => setAdminPage('lots')}>Quản lý bãi</button>
            <button type="button" aria-current={adminPage === 'drivers' ? 'page' : undefined} onClick={() => setAdminPage('drivers')}>Tài xế</button>
          </nav>
        )}
        {lotMessage && <p className="success-message">{lotMessage}</p>}
        {user.role === 'MANAGER' && managerPage === 'overview' && managerLots.filter((lot) => lot.is_banned).map((lot) => (
          <p className="error-message parking-ban-notice" key={lot.id}>
            Bãi "{lot.name}" đã bị ADMIN cấm. Bãi được ẩn khỏi tài xế; vui lòng liên hệ ADMIN nếu cần hỗ trợ.
          </p>
        ))}
        {((user.role === 'ADMIN' && adminPage === 'overview') || (user.role === 'MANAGER' && managerPage === 'overview')) && dashboard && (
          <section className="role-dashboard">
            <div className="section-heading">
              <div><p className="eyebrow">{user.role === 'ADMIN' ? '' : ''}</p><h2>Tổng quan vận hành</h2></div>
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
            {user.role === 'MANAGER' && <div className="manager-reservations"><h3>Xe và đơn tại bãi</h3>{managerReservations.length === 0 ? <p className="state-message">Chưa có reservation.</p> : managerReservations.slice(0, 5).map((reservation) => <div className="manager-row" key={reservation.id}><span>{reservation.license_plate}</span><span>{reservation.booking_type}</span><strong>{RESERVATION_STATUS_LABEL[reservation.status]}</strong></div>)}</div>}
          </section>
        )}
        {user.role === 'MANAGER' && managerPage === 'manage' && (
          <section className="manager-ops">
            <div className="section-heading">
              <div>
                <p className="eyebrow"></p>
                <h2>Quản lý bãi</h2>
              </div>
            </div>
            {managerMessage && <p className="success-message">{managerMessage}</p>}
            <nav className="manager-function-grid" aria-label="Chức năng quản lý bãi">
              <button type="button" aria-pressed={managerManageSection === 'lots'} onClick={() => setManagerManageSection('lots')}>
                <strong>Thông tin & tình trạng bãi</strong>
                <span>Sửa tên, giá, sức chứa; tạm ngưng hoặc mở lại</span>
              </button>
              <button type="button" aria-pressed={managerManageSection === 'access'} onClick={() => setManagerManageSection('access')}>
                <strong>Quản lý ra vào</strong>
                <span>Tạo đơn walk-in và check-in qua cổng</span>
              </button>
              <button type="button" aria-pressed={managerManageSection === 'payments'} onClick={() => { setManagerManageSection('payments'); void refreshManagerReservations() }}>
                <strong>Đơn & thanh toán</strong>
                <span>Theo dõi reservation, checkout và khoản thu</span>
              </button>
            </nav>
            {managerManageSection === 'lots' && <section className="manager-owned-lots">
              <div className="section-heading">
                <div><p className="eyebrow"></p><h3>Bãi của tôi</h3></div>
                <span>{managerLots.length} bãi</span>
              </div>
              {managerLots.length === 0 ? (
                <p className="state-message">Bạn chưa đăng ký bãi nào.</p>
              ) : managerLots.map((lot) => (
                <article className="manager-lot-row" key={lot.id}>
                  <div>
                    <strong>{lot.name}</strong>
                    <span>{lot.address} · {lot.district} · {Number(lot.hourly_rate).toLocaleString('vi-VN')}đ/giờ</span>
                  </div>
                  <span className={`status-pill ${lot.is_banned ? 'status-expired' : lot.status === 'APPROVED' ? 'status-completed' : 'status-holding'}`}>
                    {lot.is_banned ? 'Bị cấm' : !lot.is_operational ? 'Tạm ngưng' : lot.status === 'APPROVED' ? 'Đã duyệt' : lot.status === 'PENDING' ? 'Chờ duyệt' : 'Bị từ chối'}
                  </span>
                  <strong>{lot.available_slots}/{lot.total_slots} chỗ trống</strong>
                  {lot.is_banned ? (
                    <div className="manager-lot-request">
                      <button className="mini-button" type="button" disabled={lotManagerRequests.some((request) => request.parking_lot_id === lot.id && request.request_type === 'BAN_APPEAL' && request.status === 'OPEN')} onClick={() => sendLotManagerRequest(lot.id, 'BAN_APPEAL')}>
                        {lotManagerRequests.some((request) => request.parking_lot_id === lot.id && request.request_type === 'BAN_APPEAL' && request.status === 'OPEN') ? 'Đã gửi kháng cáo' : 'Kháng cáo xin mở lại'}
                      </button>
                    </div>
                  ) : lot.status === 'PENDING' ? (
                    <div className="manager-lot-request">
                      <button className="mini-button" type="button" disabled={lotManagerRequests.some((request) => request.parking_lot_id === lot.id && request.request_type === 'REVIEW_REMINDER' && request.status === 'OPEN')} onClick={() => sendLotManagerRequest(lot.id, 'REVIEW_REMINDER')}>
                        {lotManagerRequests.some((request) => request.parking_lot_id === lot.id && request.request_type === 'REVIEW_REMINDER' && request.status === 'OPEN') ? 'Đã nhắc ADMIN' : 'Nhắc ADMIN duyệt'}
                      </button>
                    </div>
                  ) : lot.status === 'APPROVED' ? (
                    <>
                      <div className="manager-lot-actions">
                        <button className="mini-button" type="button" onClick={() => setEditingManagerLot({ ...lot })}>Sửa bãi/giá</button>
                        <button className={lot.is_operational ? 'reject-button' : 'mini-button'} type="button" onClick={() => toggleManagerLotOperational(lot)}>{lot.is_operational ? 'Tạm ngưng' : 'Mở kinh doanh'}</button>
                      </div>
                    </>
                  ) : <p className="state-message">Bãi đã bị từ chối. Vui lòng liên hệ ADMIN để biết thêm chi tiết.</p>}
                </article>
              ))}
            </section>}
            {managerManageSection === 'access' && <div className="manager-op-grid">
              <form className="panel-box" onSubmit={submitWalkInReservation}>
                <h3>Xe vào bãi (Walk-in)</h3>
                <label>
                  Bãi đỗ
                  <select value={walkInLotId} onChange={(event) => setWalkInLotId(event.target.value)} required>
                    <option value="">Chọn bãi của bạn</option>
                    {managerLots.filter((lot) => lot.status === 'APPROVED' && !lot.is_banned && lot.is_operational && lot.available_slots > 0).map((lot) => (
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
            </div>}

            {managerManageSection === 'payments' && <div className="manager-table">
              <button className="secondary-button compact" type="button" onClick={refreshManagerReservations}>Làm mới danh sách đơn</button>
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
                    <span className={`status-pill status-${reservation.status.toLowerCase()}`}>{RESERVATION_STATUS_LABEL[reservation.status]}</span>
                    <span>{reservation.guest_phone}</span>
                    <div className="manager-action-stack">
                      {reservation.status === 'HOLDING' && (
                        <button className="mini-button" type="button" onClick={() => handleManagerCheckIn(reservation.id)}>Check-in</button>
                      )}
                      {reservation.status === 'CHECKED_IN' && (
                        <button className="mini-button" type="button" onClick={() => openCheckout(reservation.id)}>Thanh toán</button>
                      )}
                      {reservation.status === 'COMPLETED' && (
                        <button className="mini-button secondary" type="button" onClick={() => viewPayment(reservation.id)}>Xem thanh toán</button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>}

            {managerManageSection === 'payments' && paymentDetails && (
              <div className="payment-panel">
                <h3>Thanh toán</h3>
                <p>Số tiền: {Number(paymentDetails.amount).toLocaleString('vi-VN')} đ</p>
                <p>Phương thức: {paymentDetails.payment_method}</p>
              </div>
            )}
          </section>
        )}

        {user.role === 'ADMIN' && adminPage === 'review' && (
          <section className="review-section">
            <div className="section-heading"><div><p className="eyebrow"></p><h2>Bãi chờ duyệt</h2></div><span>{reviewLots.filter((lot) => lot.status === 'PENDING').length} bãi</span></div>
            {reviewMessage && <p className="success-message">{reviewMessage}</p>}
            <section className="manager-requests-panel">
              <div className="section-heading"><h3>Nhắc duyệt / kháng cáo</h3><span>{lotManagerRequests.filter((request) => request.status === 'OPEN').length} yêu cầu đang mở</span></div>
              {lotManagerRequests.length === 0 ? <p className="state-message">Chưa có nhắc duyệt hoặc kháng cáo riêng. {reviewLots.filter((lot) => lot.status === 'PENDING').length} hồ sơ bãi chờ duyệt được liệt kê bên dưới.</p> : lotManagerRequests.map((request) => (
                <article className="manager-request-row" key={request.id}>
                  <div>
                    <strong>{request.request_type === 'BAN_APPEAL' ? 'Kháng cáo xin mở lại bãi' : 'Nhắc duyệt hồ sơ'}</strong>
                    <span>{request.parking_lot_name} · {request.manager_name} · {new Date(request.created_at).toLocaleString('vi-VN')}</span>
                    {request.message && <p>{request.message}</p>}
                  </div>
                  {request.status === 'OPEN' ? <button className="mini-button" type="button" onClick={() => resolveLotManagerRequest(request.id)}>Đánh dấu đã xử lý</button> : <span className="status-pill status-completed">Đã xử lý</span>}
                </article>
              ))}
            </section>
            {reviewLots.filter((lot) => lot.status === 'PENDING').map((lot) => (
              <article className="review-row" key={lot.id}>
                <div><strong>{lot.name}</strong><span>{lot.district} · {lot.address} · {lot.total_slots} chỗ</span></div>
                <div className="review-actions"><button className="book-button" type="button" onClick={() => reviewLot(lot.id, true)}>Duyệt</button><button className="reject-button" type="button" onClick={() => reviewLot(lot.id, false)}>Từ chối</button></div>
              </article>
            ))}
            <div className="section-heading admin-subheading">
              <div><p className="eyebrow"></p><h3>Lịch sử duyệt</h3></div>
              <span>{reviewLots.filter((lot) => lot.status !== 'PENDING').length} bãi</span>
            </div>
            {reviewLots.filter((lot) => lot.status !== 'PENDING').length === 0 ? (
              <p className="state-message">Chưa có quyết định duyệt bãi.</p>
            ) : reviewLots.filter((lot) => lot.status !== 'PENDING').map((lot) => (
              <article className="review-row" key={lot.id}>
                <div><strong>{lot.name}</strong><span>{lot.district} · {lot.address} · {lot.total_slots} chỗ</span></div>
                <span className={`status-pill ${lot.status === 'APPROVED' ? 'status-completed' : 'status-expired'}`}>
                  {lot.status === 'APPROVED' ? 'Đã duyệt' : 'Đã từ chối'}
                </span>
              </article>
            ))}
          </section>
        )}
        {user.role === 'ADMIN' && adminPage === 'lots' && (
          <section className="review-section">
            <div className="section-heading">
              <div><p className="eyebrow"></p><h2>Quản lý bãi xe</h2></div>
              <span>{adminLots.filter((lot) => lot.status === 'APPROVED').length} bãi</span>
            </div>
            {adminMessage && <p className="success-message">{adminMessage}</p>}
            {adminLots.filter((lot) => lot.status === 'APPROVED').length === 0 ? (
              <p className="state-message">Chưa có bãi đã duyệt để quản lý.</p>
            ) : adminLots.filter((lot) => lot.status === 'APPROVED').map((lot) => (
              <article className="review-row" key={lot.id}>
                <div>
                  <strong>{lot.name}</strong>
                  <span>{lot.district} · {lot.address} · {lot.available_slots}/{lot.total_slots} chỗ · {lot.status}{lot.is_banned ? ' · ĐANG BỊ CẤM' : ''}</span>
                </div>
                <div className="review-actions">
                  <button className="mini-button" type="button" onClick={() => setEditingAdminLot({ ...lot })}>Sửa</button>
                  <button className={lot.is_banned ? 'mini-button' : 'reject-button'} type="button" onClick={() => toggleParkingBan(lot)}>{lot.is_banned ? 'Bỏ cấm' : 'Cấm bãi'}</button>
                  <button className="reject-button" type="button" onClick={() => removeAdminLot(lot)}>Xóa</button>
                </div>
              </article>
            ))}
          </section>
        )}

        {user.role === 'ADMIN' && adminPage === 'drivers' && (
          <section className="review-section">
            <div className="section-heading admin-subheading">
              <div><p className="eyebrow"></p><h2>Quản lý tài xế</h2></div>
              <span>{adminDrivers.length} tài xế</span>
            </div>
            {adminMessage && <p className="success-message">{adminMessage}</p>}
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
                <div><p className="eyebrow"></p><h2>Sửa thông tin bãi</h2></div>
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
        {editingManagerLot && (
          <div className="modal-backdrop" role="presentation">
            <form className="booking-modal" onSubmit={saveManagerLot}>
              <div className="modal-heading">
                <div><p className="eyebrow"></p><h2>Sửa bãi và giá</h2></div>
                <button className="close-button" type="button" onClick={() => setEditingManagerLot(null)} aria-label="Đóng">×</button>
              </div>
              <label>Tên bãi<input value={editingManagerLot.name} onChange={(event) => setEditingManagerLot((lot) => lot ? { ...lot, name: event.target.value } : lot)} required /></label>
              <label>Địa chỉ<input value={editingManagerLot.address} onChange={(event) => setEditingManagerLot((lot) => lot ? { ...lot, address: event.target.value } : lot)} required /></label>
              <label>Khu vực<input value={editingManagerLot.district ?? ''} onChange={(event) => setEditingManagerLot((lot) => lot ? { ...lot, district: event.target.value } : lot)} required /></label>
              <label>Tổng số chỗ<input type="number" min="0" value={editingManagerLot.total_slots} onChange={(event) => setEditingManagerLot((lot) => lot ? { ...lot, total_slots: Number(event.target.value) } : lot)} required /></label>
              <label>Giá mỗi giờ (đ)<input type="number" min="1" step="1000" value={editingManagerLot.hourly_rate} onChange={(event) => setEditingManagerLot((lot) => lot ? { ...lot, hourly_rate: Number(event.target.value) } : lot)} required /></label>
              <p className="form-note">Đổi địa chỉ, khu vực hoặc tổng số chỗ của bãi đã duyệt sẽ phải chờ ADMIN duyệt lại.</p>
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
        {user.role === 'MANAGER' && managerPage === 'register' && (
          <section className="manager-registration-page">
            <div className="section-heading">
              <div><p className="eyebrow"></p><h1>Đăng ký bãi mới</h1></div>
            </div>
            <form className="manager-registration-form" onSubmit={submitLot}>
              <label>Tên bãi<input value={lotName} onChange={(event) => setLotName(event.target.value)} required /></label>
              <label>Địa chỉ<input value={lotAddress} onChange={(event) => setLotAddress(event.target.value)} required /></label>
              <label>Khu vực<select value={lotDistrict} onChange={(event) => setLotDistrict(event.target.value)}><option>Hai Chau</option><option>Thanh Khe</option><option>Son Tra</option><option>Ngu Hanh Son</option><option>Lien Chieu</option><option>Cam Le</option><option>Hoa Vang</option></select></label>
              <label>Tổng số chỗ<input type="number" min="1" value={lotSlots} onChange={(event) => setLotSlots(event.target.value)} required /></label>
              <label>Giá mỗi giờ (đ)<input type="number" min="1" step="1000" value={lotHourlyRate} onChange={(event) => setLotHourlyRate(event.target.value)} required /></label>
              <LocationPicker value={lotPosition} onChange={setLotPosition} />
              <button className="primary-button" type="submit" disabled={!lotPosition}>Gửi đăng ký</button>
            </form>
          </section>
        )}
        {user.role === 'DRIVER' && driverPage === 'parking' && (
          <section className="driver-workspace">
            <aside className="driver-sidebar">
              <div className="driver-sidebar-heading">
                <p className="eyebrow"></p>
                <h1>Tìm bãi gần bạn</h1>
              </div>
              <div className="driver-filters">
                <input type="search" value={parkingSearch} onChange={(event) => setParkingSearch(event.target.value)} placeholder="Tìm bãi hoặc khu vực" aria-label="Tìm bãi hoặc khu vực" />
                <label className="availability-filter"><input type="checkbox" checked={onlyAvailable} onChange={(event) => setOnlyAvailable(event.target.checked)} /> Chỉ hiện bãi còn chỗ</label>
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
              </div>
              {parkingLoading && <p className="state-message driver-list-state">Đang tìm bãi đỗ...</p>}
              {parkingError && <p className="error-message driver-list-state">{parkingError}</p>}
              {bookingError && <p className="error-message driver-list-state">{bookingError}</p>}
              {bookingSuccess && (
                <section className="booking-success driver-booking-success">
                  <p className="eyebrow">ĐẶT CHỖ THÀNH CÔNG</p>
                  <h2>Mã của bạn: {bookingSuccess.booking_code}</h2>
                  <p>Hãy lưu mã đặt chỗ để sử dụng khi check-in.</p>
                </section>
              )}
              <div className="driver-lot-list">
                {!parkingLoading && !parkingError && visibleParkingLots.length === 0 ? (
                  <p className="state-message">Không tìm thấy bãi phù hợp.</p>
                ) : visibleParkingLots.map((lot) => {
                  const mapQuery = lot.latitude !== null && lot.longitude !== null
                    ? `${lot.latitude},${lot.longitude}`
                    : encodeURIComponent(lot.address)
                  const availability = lot.total_slots > 0 ? Math.round(lot.available_slots / lot.total_slots * 100) : 0
                  return (
                    <article className="driver-lot-card" key={lot.id}>
                      <div className="driver-lot-title">
                        <h2>{lot.name}</h2>
                        <strong>{Number(lot.hourly_rate).toLocaleString('vi-VN')}đ/giờ</strong>
                      </div>
                      <p>{lot.address}, {lot.district ?? 'Đà Nẵng'}</p>
                      <div className="availability-track"><span style={{ width: `${availability}%` }} /></div>
                      <div className="driver-lot-footer">
                        <span>{lot.available_slots}/{lot.total_slots} chỗ trống</span>
                        <a href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noreferrer">Chỉ đường</a>
                      </div>
                      {lot.available_slots > 0 && <button className="book-button" type="button" onClick={() => openBooking(lot)}>Đặt chỗ</button>}
                    </article>
                  )
                })}
              </div>
            </aside>
            <div className="driver-map-panel">
              <ParkingMap lots={visibleParkingLots} onBook={openBooking} />
            </div>
          </section>
        )}
        {user.role === 'DRIVER' && (driverPage === 'my-spots' || driverPage === 'history') && (
          <section className="driver-reservations-page">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{driverPage === 'my-spots' ? '' : ''}</p>
                <h1>{driverPage === 'my-spots' ? 'Chỗ của tôi' : 'Lịch sử đặt chỗ'}</h1>
              </div>
              <span>{driverPage === 'my-spots' ? activeReservations.length : reservationHistory.length} đơn</span>
            </div>
            {((driverPage === 'my-spots' && activeReservations.length === 0) || (driverPage === 'history' && reservationHistory.length === 0)) ? (
              <p className="state-message">{driverPage === 'my-spots' ? 'Bạn không có chỗ đang giữ hoặc đang gửi.' : 'Bạn chưa có lịch sử đặt chỗ.'}</p>
            ) : (
              <div className="history-list">
                {(driverPage === 'my-spots' ? activeReservations : reservationHistory).map((reservation) => (
                  <article className="reservation-card" key={reservation.id}>
                    <div className="reservation-card-heading">
                      <div>
                        <span className="reservation-code-label">MÃ ĐẶT CHỖ</span>
                        <strong className="reservation-code">{reservation.booking_code}</strong>
                      </div>
                      <span className={`status-pill status-${reservation.status.toLowerCase()}`}>
                        {RESERVATION_STATUS_LABEL[reservation.status]}
                      </span>
                    </div>
                    <div className="reservation-card-details">
                      <span>Bãi xe <strong>{reservation.parking_lot_name}</strong></span>
                      <span>Biển số <strong>{reservation.license_plate}</strong></span>
                      <span>Điện thoại <strong>{reservation.guest_phone}</strong></span>
                      <span>Đặt lúc <strong>{new Date(getReservationTime(reservation.created_at)).toLocaleString('vi-VN')}</strong></span>
                      {reservation.status === 'COMPLETED' && <span>Thành tiền <strong>{Number(reservation.total_price).toLocaleString('vi-VN')} đ</strong></span>}
                    </div>
                    {reservation.status === 'HOLDING' && <CheckInCountdown createdAt={reservation.created_at} />}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {user.role === 'DRIVER' && driverPage === 'reputation' && (
          <section className="driver-reservations-page reputation-page">
            <div className="reputation-summary">
              <p className="eyebrow">ĐIỂM UY TÍN HIỆN TẠI</p>
              <strong>{reputationScore ?? user.reputation_score}</strong>
              <span>/ 100 điểm</span>
            </div>
            <div className="section-heading">
              <div><p className="eyebrow">BIẾN ĐỘNG ĐIỂM</p><h2>Lịch sử cộng/trừ điểm</h2></div>
              <span>{reputationHistory.length} lần</span>
            </div>
            {reputationHistory.length === 0 ? (
              <p className="state-message">Chưa có biến động điểm được ghi nhận. Lịch sử bắt đầu lưu từ thời điểm này.</p>
            ) : (
              <div className="reputation-history-list">
                {reputationHistory.map((entry) => (
                  <article className="reputation-entry" key={entry.id}>
                    <div>
                      <strong>{entry.reason}</strong>
                      <span>{new Date(getUtcTime(entry.created_at)).toLocaleString('vi-VN')}{entry.reservation_id ? ` · Mã đơn ${entry.reservation_id}` : ''}</span>
                    </div>
                    <strong className={entry.points_delta > 0 ? 'points-gained' : 'points-deducted'}>
                      {entry.points_delta > 0 ? '+' : ''}{entry.points_delta} điểm
                    </strong>
                  </article>
                ))}
              </div>
            )}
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
    <main className={authMode === 'register' ? 'login-layout register-mode' : 'login-layout'}>
      <section className="login-intro">
        <div className="login-brand-line">
          <div className="brand-mark">SP</div>
          <p className="eyebrow">DA NANG · SMART PARKING</p>
        </div>
        <h1>Đỗ xe nhẹ nhàng hơn.</h1>
        <p className="intro-copy">
          Tìm bãi, giữ chỗ trước và đến đúng nơi mà không phải vòng xe tìm chỗ.
        </p>
      </section>

      <section className="login-panel">
        <p className="eyebrow"></p>
        <div className="auth-tabs" aria-label="Tài khoản">
          <button className={authMode === 'login' ? 'active' : ''} type="button" onClick={() => setAuthMode('login')}>Đăng nhập</button>
          <button className={authMode === 'register' ? 'active' : ''} type="button" onClick={() => setAuthMode('register')}>Đăng ký</button>
        </div>
        {authMode === 'register' && (
          <div className="auth-tabs account-type-tabs" role="group" aria-label="Loại tài khoản đăng ký">
            <button className={registerRole === 'driver' ? 'active' : ''} type="button" onClick={() => setRegisterRole('driver')}>Tài xế</button>
            <button className={registerRole === 'manager' ? 'active' : ''} type="button" onClick={() => setRegisterRole('manager')}>Chủ bãi</button>
          </div>
        )}
        <h2>{authMode === 'login' ? '' : registerRole === 'manager' ? '' : ''}</h2>
        <p className="panel-copy">{authMode === 'login' ? 'Dùng email tài khoản của bạn để tiếp tục.' : ''}</p>
        <form onSubmit={handleSubmit}>
          {authMode === 'register' && <>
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
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </label>
          {error && <p className="error-message">{error}</p>}
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? 'Đang xử lý...' : authMode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default App
