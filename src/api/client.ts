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
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  owner_id: number | null
  created_at: string
}

export type Reservation = {
  id: number
  parking_lot_id: number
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
}): Promise<ParkingLot> {
  const { data } = await api.post<ParkingLot>('/parking/lots/', {
    ...input,
    available_slots: 0,
  })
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
  start_time: string
  end_time: string
  license_plate: string
  guest_phone: string
}): Promise<Reservation> {
  const { data } = await api.post<Reservation>('/reservations/', {
    ...input,
    booking_type: 'ONLINE',
  })
  return data
}

export async function getMyReservations(): Promise<Reservation[]> {
  const { data } = await api.get<Reservation[]>('/reservations/me')
  return data
}

export function logout() {
  localStorage.removeItem('smart_parking_token')
}

export default api
