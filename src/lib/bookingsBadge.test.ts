import { beforeEach, describe, expect, it } from 'vitest'
import { readBookingsSeen, writeBookingsSeen } from './bookingsBadge'

describe('bookings seen markers', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('keeps the legacy tours key as the default', () => {
    writeBookingsSeen(4)
    expect(readBookingsSeen()).toBe(4)
    expect(window.localStorage.getItem('navBookingsSeen')).toBe('4')
  })

  it('stores stays seen counts separately from tours', () => {
    writeBookingsSeen(3, 'tours')
    writeBookingsSeen(1, 'stays')

    expect(readBookingsSeen('tours')).toBe(3)
    expect(readBookingsSeen('stays')).toBe(1)
  })
})
