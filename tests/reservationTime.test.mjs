import assert from 'node:assert/strict'
import test from 'node:test'
import { getRemainingSeconds, getReservationTime } from '../src/reservationTime.ts'

test('timezone-less PostgreSQL reservation timestamps use UTC+7', () => {
  const now = Date.parse('2026-12-07T03:12:30Z')
  assert.equal(getReservationTime('2026-12-07T10:12:00'), Date.parse('2026-12-07T03:12:00Z'))
  assert.equal(getRemainingSeconds('2026-12-07T10:12:00', now), 870)
})

test('explicit UTC and other offsets are respected', () => {
  const now = Date.parse('2026-12-07T03:12:30Z')
  assert.equal(getRemainingSeconds('2026-12-07T03:12:00Z', now), 870)
  assert.equal(getRemainingSeconds('2026-12-07T08:42:00+05:30', now), 870)
})

test('expired and malformed timestamps are distinguishable', () => {
  const now = Date.parse('2026-12-07T03:28:00Z')
  assert.equal(getRemainingSeconds('2026-12-07T10:12:00', now), 0)
  assert.ok(Number.isNaN(getRemainingSeconds('invalid', now)))
})
