import { useState } from 'react'
import { formatAmountInput, parseAmount } from '../budget/money'
import { splitRemainder } from '../budget/transactions'

/** A split as a form holds it: amounts are the text typed, not cents yet. */
export interface DraftRow {
  key: number
  budgetId: string | null
  amount: string
  note: string
}

export type DraftRowInput = Omit<DraftRow, 'key'>

export const BLANK_ROW: DraftRowInput = { budgetId: null, amount: '', note: '' }

/**
 * The split half of a transaction form: the rows, whether they account for the
 * total, and the cents they come to. `SplitRows` draws it.
 *
 * It works in whatever sign the form around it does. The transaction editor
 * types spending as a negative; the receipt screen types plain figures and
 * applies the direction on the way out.
 */
export function useSplitRows(
  totalCents: number | null,
  initial: () => DraftRowInput[],
) {
  const [rows, setRows] = useState<DraftRow[]>(() =>
    initial().map((row, key) => ({ ...row, key })),
  )
  const [nextKey, setNextKey] = useState(rows.length)

  // A row with an unreadable amount counts as zero here so the remainder keeps
  // updating as it is typed; the save button is what refuses to proceed.
  const rowCents = rows.map((row) => parseAmount(row.amount) ?? 0)
  const remainder =
    totalCents === null
      ? null
      : splitRemainder(
          totalCents,
          rowCents.map((cents) => ({ amountCents: cents })),
        )

  const complete =
    totalCents !== null &&
    rows.length > 0 &&
    rows.every(
      (row, index) =>
        row.budgetId !== null &&
        parseAmount(row.amount) !== null &&
        rowCents[index] !== 0,
    )

  const update = (key: number, patch: Partial<DraftRowInput>) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    )
  }

  const add = () => {
    // A new row is pre-filled with whatever is still unaccounted for, which is
    // the amount it almost always wants to be — splitting a receipt means
    // peeling an amount off the total, not typing two numbers that happen to
    // add up.
    setRows((current) => [
      ...current,
      {
        ...BLANK_ROW,
        key: nextKey,
        amount: remainder ? formatAmountInput(remainder) : '',
      },
    ])
    setNextKey((key) => key + 1)
  }

  const remove = (key: number) => {
    setRows((current) => current.filter((row) => row.key !== key))
  }

  /** Starts over from a different set, as when a form adopts a transaction. */
  const replace = (next: readonly DraftRowInput[]) => {
    setRows(next.map((row, index) => ({ ...row, key: nextKey + index })))
    setNextKey((key) => key + next.length)
  }

  const addRemainderToLast = () => {
    const last = rows.at(-1)
    if (!last || !remainder) return
    update(last.key, {
      amount: formatAmountInput((parseAmount(last.amount) ?? 0) + remainder),
    })
  }

  return {
    rows,
    remainder,
    /** Whether every row is filled in and together they make the total. */
    ready: complete && remainder === 0,
    /** The rows as they would be saved. Only meaningful once `ready`. */
    splits: rows.map((row, index) => ({
      // `ready` is what establishes this is set; the assertion is for the type
      // checker, not a claim the form makes on its own.
      budgetId: row.budgetId as string,
      amountCents: rowCents[index],
      note: row.note,
    })),
    update,
    add,
    remove,
    replace,
    addRemainderToLast,
  }
}

export type SplitRowsState = ReturnType<typeof useSplitRows>
