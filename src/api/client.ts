import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('smart_parking_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export type User = {
  id: number
  full_name: string
  email: string
  phone: string | null
  role: 'ADMIN' | 'MANAGER' | 'DRIVER'
  is_active: boolean
  reputation_score: number
  created_at: string
}

export type ParkingLot = {
  id: number
  name: string
  address: string
  district: string | null
  latitude: number | null
  longitude: number | null
  total_slots: number
  available_slots: number
  hourly_rate: number
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  is_banned: boolean
  is_operational: boolean
  owner_id: number | null
  created_at: string
}

export type ParkingLotManagerRequest = {
  id: number
  parking_lot_id: number
  parking_lot_name: string
  manager_name: string
  request_type: 'BAN_APPEAL' | 'REVIEW_REMINDER'
  message: string | null
  status: 'OPEN' | 'RESOLVED'
  created_at: string
}

export type Reservation = {
  id: number
  parking_lot_id: number
  parking_lot_name: string
  user_id: number | null
  start_time: string
  end_time: string
  booking_code: string
  license_plate: string
  guest_phone: string
  booking_type: 'ONLINE' | 'WALK_IN'
  status: 'HOLDING' | 'CHECKED_IN' | 'COMPLETED' | 'EXPIRED'
  total_price: number
  created_at: string
}

export type ReputationChange = {
  id: number
  reservation_id: number | null
  points_delta: number
  reason: string
  created_at: string
}

export type DriverReputationHistory = {
  reputation_score: number
  entries: ReputationChange[]
}

export type Payment = {
  id: number
  reservation_id: number
  amount: number
  payment_method: 'CASH' | 'BANK_TRANSFER'
  status: string
  confirmed_at: string
}

export type CheckoutQuote = {
  amount: number
}

export type ManagerDashboard = {
  parking_lot_count: number
  total_slots: number
  available_slots: number
  occupied_slots: number
  reservation_count: number
  holding_count: number
  checked_in_count: number
  completed_count: number
  expired_count: number
  online_count: number
  walk_in_count: number
  completed_revenue: number
}

export type AdminDashboard = ManagerDashboard & {
  pending_parking_lot_count: number
  approved_parking_lot_count: number
  rejected_parking_lot_count: number
  user_count: number
  manager_count: number
}

type LoginResponse = {
  access_token: string
  token_type: string
}

export async function login(email: string, password: string): Promise<User> {
  const form = new URLSearchParams()
  form.set('username', email)
  form.set('password', password)

  const { data } = await api.post<LoginResponse>('/users/login', form, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  localStorage.setItem('smart_parking_token', data.access_token)

  const profile = await api.get<User>('/users/me')
  return profile.data
}

export async function registerUser(input: {
  full_name: string
  phone: string
  email: string
  password: string
}, manager: boolean): Promise<User> {
  const { data } = await api.post<User>(manager ? '/users/manager-register' : '/users/', {
    ...input,
    role: manager ? 'MANAGER' : 'DRIVER',
  })
  return data
}

export async function createParkingLot(input: {
  name: string
  address: string
  district: string
  total_slots: number
  hourly_rate: number
  latitude: number
  longitude: number
}): Promise<ParkingLot> {
  const { data } = await api.post<ParkingLot>('/parking/lots/', {
    ...input,
    available_slots: 0,
  })
  return data
}

export async function getManageableLots(): Promise<ParkingLot[]> {
  const { data } = await api.get<ParkingLot[]>('/parking/lots/manage')
  return data
}

export async function updateParkingLot(lot: ParkingLot): Promise<ParkingLot> {
  const { data } = await api.put<ParkingLot>(`/parking/lots/${lot.id}`, lot)
  return data
}

export async function deleteParkingLot(lotId: number): Promise<void> {
  await api.delete(`/parking/lots/${lotId}`)
}

export async function setParkingLotBanned(lotId: number, isBanned: boolean): Promise<ParkingLot> {
  const { data } = await api.put<ParkingLot>(`/parking/lots/${lotId}/ban`, { is_banned: isBanned })
  return data
}

export async function setParkingLotOperational(lotId: number, isOperational: boolean): Promise<ParkingLot> {
  const { data } = await api.put<ParkingLot>(`/parking/lots/${lotId}/operational`, { is_operational: isOperational })
  return data
}

export async function getAdminDrivers(): Promise<User[]> {
  const { data } = await api.get<User[]>('/users/', { params: { role: 'DRIVER' } })
  return data
}

export async function updateAdminDriver(
  userId: number,
  input: Pick<User, 'full_name' | 'email' | 'phone'>,
): Promise<User> {
  const { data } = await api.patch<User>(`/users/drivers/${userId}`, input)
  return data
}

export async function deleteAdminDriver(userId: number): Promise<void> {
  await api.delete(`/users/drivers/${userId}`)
}

export async function setAdminDriverActive(userId: number, isActive: boolean): Promise<User> {
  const { data } = await api.patch<User>(`/users/drivers/${userId}/status`, { is_active: isActive })
  return data
}

export async function reviewParkingLot(lotId: number, approved: boolean): Promise<ParkingLot> {
  const { data } = await api.put<ParkingLot>(`/parking/lots/${lotId}/${approved ? 'approve' : 'reject'}`)
  return data
}

export async function createParkingLotManagerRequest(
  lotId: number,
  requestType: ParkingLotManagerRequest['request_type'],
  message?: string,
): Promise<ParkingLotManagerRequest> {
  const { data } = await api.post<ParkingLotManagerRequest>(`/parking/lots/${lotId}/requests`, {
    request_type: requestType,
    message,
  })
  return data
}

export async function getParkingLotManagerRequests(): Promise<ParkingLotManagerRequest[]> {
  const { data } = await api.get<ParkingLotManagerRequest[]>('/parking/lots/requests')
  return data
}

export async function resolveParkingLotManagerRequest(requestId: number): Promise<ParkingLotManagerRequest> {
  const { data } = await api.put<ParkingLotManagerRequest>(`/parking/lots/requests/${requestId}/resolve`)
  return data
}


export async function getParkingLots(district?: string): Promise<ParkingLot[]> {
  const { data } = await api.get<ParkingLot[]>('/parking/lots/', {
    params: district ? { district } : undefined,
  })
  return data
}

export async function createReservation(input: {
  parking_lot_id: number
  license_plate: string
  guest_phone: string
}): Promise<Reservation> {
  const { data } = await api.post<Reservation>('/reservations/', {
    ...input,
    booking_type: 'ONLINE',
  })
  return data
}

export async function createWalkInReservation(input: {
  parking_lot_id: number
  license_plate: string
  guest_phone?: string
}): Promise<Reservation> {
  const { data } = await api.post<Reservation>('/reservations/walk-in', input)
  return data
}

export async function gateCheckInReservation(input: {
  booking_code: string
  guest_phone: string
  license_plate: string
}): Promise<Reservation> {
  const { data } = await api.post<Reservation>('/reservations/gate-check-in', input)
  return data
}

export async function managerCheckInReservation(reservationId: number): Promise<Reservation> {
  const { data } = await api.put<Reservation>(`/reservations/${reservationId}/check-in`)
  return data
}

export async function checkoutReservation(
  reservationId: number,
  input: {
    payment_method: 'CASH' | 'BANK_TRANSFER'
    amount: number
  },
): Promise<Reservation> {
  const { data } = await api.put<Reservation>(`/reservations/${reservationId}/check-out`, input)
  return data
}

export async function getCheckoutQuote(reservationId: number): Promise<CheckoutQuote> {
  const { data } = await api.get<CheckoutQuote>(`/reservations/${reservationId}/checkout-quote`)
  return data
}

export async function getReservationPayment(reservationId: number): Promise<Payment> {
  const { data } = await api.get<Payment>(`/reservations/${reservationId}/payment`)
  return data
}

export async function getMyReservations(): Promise<Reservation[]> {
  const { data } = await api.get<Reservation[]>('/reservations/me')
  return data
}

export async function getDriverReputationHistory(): Promise<DriverReputationHistory> {
  const { data } = await api.get<DriverReputationHistory>('/users/me/reputation-history')
  return data
}

export async function getManagerReservations(): Promise<Reservation[]> {
  const { data } = await api.get<Reservation[]>('/reservations/manage')
  return data
}

export async function getManagerDashboard(): Promise<ManagerDashboard> {
  const { data } = await api.get<ManagerDashboard>('/reports/manager-dashboard')
  return data
}

export async function getAdminDashboard(): Promise<AdminDashboard> {
  const { data } = await api.get<AdminDashboard>('/reports/admin-dashboard')
  return data
}

export function logout() {
  localStorage.removeItem('smart_parking_token')
}

export default api
