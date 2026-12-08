const HOLDING_SECONDS = 15 * 60

export function getReservationTime(value: string): number {
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
  // The existing PostgreSQL database stores timezone-less reservation times in UTC+7.
  return Date.parse(hasTimezone ? value : `${value}+07:00`)
}

export function getRemainingSeconds(createdAt: string, now: number): number {
  return Math.max(0, Math.ceil((getReservationTime(createdAt) + HOLDING_SECONDS * 1000 - now) / 1000))
}
