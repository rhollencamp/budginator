/**
 * Working through photographed receipts.
 *
 * A receipt is often the third record of one purchase: it may already have
 * been typed in at the shop, or imported from the bank and budgeted, by the
 * time anybody gets to the photo. Entering it again would charge the budget
 * twice, so the total is checked against the ledger before a new transaction
 * is made.
 */
import { daysBetween, MAX_LINK_DAYS } from './linking'
import type { IsoDate, Receipt, Transaction } from './types'

/**
 * Transactions that could be the purchase on a receipt, nearest date first.
 *
 * The tolerance is the one bank rows are linked with — exact to the cent, and
 * within `MAX_LINK_DAYS` — because it is the same gap being allowed for. Every
 * match is returned rather than the best one: the person holding the receipt
 * can tell two $4.50 coffees apart, and this cannot.
 */
export function matchReceipt(
  transactions: readonly Transaction[],
  amountCents: number,
  date: IsoDate,
): Transaction[] {
  return transactions
    .filter(
      (transaction) =>
        transaction.amountCents === amountCents &&
        daysBetween(transaction.date, date) <= MAX_LINK_DAYS,
    )
    .sort(
      (a, b) =>
        daysBetween(a.date, date) - daysBetween(b.date, date) ||
        a.date.localeCompare(b.date) ||
        a.id.localeCompare(b.id),
    )
}

/**
 * The receipt to show after this one: the next in the queue, wrapping round to
 * any that were skipped, or null when this is the only one left.
 */
export function nextReceipt(
  receipts: readonly Receipt[],
  currentId: string,
): Receipt | null {
  const index = receipts.findIndex((receipt) => receipt.id === currentId)
  const others = [...receipts.slice(index + 1), ...receipts.slice(0, index + 1)]

  return others.find((receipt) => receipt.id !== currentId) ?? null
}
