import { describe, expect, it } from 'vitest'
import { matchReceipt, nextReceipt } from './receipts'
import type { Receipt, Transaction } from './types'

function transaction(id: string, date: string, amountCents: number) {
  return { id, date, merchant: id, amountCents, splits: [] } as Transaction
}

function receipt(id: string): Receipt {
  return { id, photoPath: `${id}.jpg`, capturedOn: '2024-03-05' }
}

describe('matchReceipt', () => {
  it('matches the amount to the cent, sign included', () => {
    const ledger = [
      transaction('same', '2024-03-05', -4210),
      transaction('a cent off', '2024-03-05', -4211),
      transaction('a refund', '2024-03-05', 4210),
    ]

    expect(matchReceipt(ledger, -4210, '2024-03-05').map((t) => t.id)).toEqual([
      'same',
    ])
  })

  it('offers every match within five days, nearest first', () => {
    const ledger = [
      transaction('too late', '2024-03-11', -450),
      transaction('five after', '2024-03-10', -450),
      transaction('day before', '2024-03-04', -450),
      transaction('same day', '2024-03-05', -450),
    ]

    expect(matchReceipt(ledger, -450, '2024-03-05').map((t) => t.id)).toEqual([
      'same day',
      'day before',
      'five after',
    ])
  })

  it('offers nothing while the date is blank', () => {
    const ledger = [transaction('t', '2024-03-05', -450)]

    expect(matchReceipt(ledger, -450, '')).toEqual([])
  })
})

describe('nextReceipt', () => {
  const queue = [receipt('a'), receipt('b'), receipt('c')]

  it('moves down the queue', () => {
    expect(nextReceipt(queue, 'a')?.id).toBe('b')
  })

  it('wraps round to the ones that were skipped', () => {
    expect(nextReceipt(queue, 'c')?.id).toBe('a')
  })

  it('has nowhere to go from the last one', () => {
    expect(nextReceipt([receipt('a')], 'a')).toBeNull()
    expect(nextReceipt([], 'a')).toBeNull()
  })
})
