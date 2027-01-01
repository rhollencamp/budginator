import { useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Group,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { formatAmountInput, parseAmount } from '../budget/money'
import { matchReceipt } from '../budget/receipts'
import type {
  Budget,
  ImportedTransaction,
  Receipt,
  Transaction,
} from '../budget/types'
import { Amount } from './Amount'
import { AmountInput } from './AmountInput'
import { DateInput } from './DateInput'
import { ReceiptPhoto } from './ReceiptPhoto'
import { SplitRows } from './SplitRows'
import { BLANK_ROW, useSplitRows } from './useSplitRows'

interface EnterReceiptViewProps {
  receipt: Receipt
  /** Whether another receipt is waiting after this one. */
  hasNext: boolean
  budgets: readonly Budget[]
  transactions: readonly Transaction[]
  imported: readonly ImportedTransaction[]
  onLoadPhoto: (path: string) => Promise<string>
  onSave: (input: {
    receiptId: string
    transactionId: string | null
    date: string
    merchant: string
    amountCents: number
    splits: { budgetId: string; amountCents: number; note: string }[]
  }) => Promise<string | null>
  onDiscard: (receiptId: string) => Promise<string | null>
  onNext: () => void
  onBack: () => void
}

/**
 * One receipt, its photo above the form it is being read into.
 *
 * Figures are typed unsigned with the direction chosen separately, as on the
 * Track screen and for the same reason: a receipt prints them that way, and a
 * phone's decimal keypad has no minus. The sign goes on as they are saved.
 */
export function EnterReceiptView({
  receipt,
  hasNext,
  budgets,
  transactions,
  imported,
  onLoadPhoto,
  onSave,
  onDiscard,
  onNext,
  onBack,
}: EnterReceiptViewProps) {
  const [total, setTotal] = useState('')
  const [direction, setDirection] = useState<'spent' | 'refunded'>('spent')
  const [merchant, setMerchant] = useState('')
  const [date, setDate] = useState(receipt.capturedOn)
  // The transaction already in the ledger that this receipt is for, if any.
  const [existing, setExisting] = useState<Transaction | null>(null)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const typed = parseAmount(total)
  const totalCents = typed === null ? null : Math.abs(typed)
  const sign = direction === 'spent' ? -1 : 1
  const splitRows = useSplitRows(totalCents, () => [BLANK_ROW])

  const matches =
    existing === null && totalCents
      ? matchReceipt(transactions, sign * totalCents, date)
      : []
  const fromBank = (transaction: Transaction) =>
    imported.some((row) => row.transactionId === transaction.id)

  const canSave = splitRows.ready && totalCents !== 0 && date !== '' && !busy

  const changeTotal = (value: string) => {
    // Most receipts are one budget, so a lone split keeps up with the total
    // until it is given a figure of its own.
    const [only, ...others] = splitRows.rows
    if (only && others.length === 0 && only.amount === total) {
      splitRows.update(only.key, { amount: value })
    }
    setTotal(value)
  }

  const adopt = (transaction: Transaction) => {
    setExisting(transaction)
    setMerchant(transaction.merchant)
    setDate(transaction.date)
    splitRows.replace(
      transaction.splits.map((split) => ({
        budgetId: split.budgetId,
        amount: formatAmountInput(sign * split.amountCents),
        note: split.note,
      })),
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (totalCents === null) return

    setBusy(true)
    const failure = await onSave({
      receiptId: receipt.id,
      transactionId: existing?.id ?? null,
      date,
      merchant,
      amountCents: sign * totalCents,
      splits: splitRows.splits.map((split) => ({
        ...split,
        amountCents: sign * split.amountCents,
      })),
    })
    setBusy(false)

    if (failure) setError(failure)
    else onNext()
  }

  const discard = async () => {
    setBusy(true)
    const failure = await onDiscard(receipt.id)
    setBusy(false)

    if (failure) setError(failure)
    else onNext()
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        <Card withBorder padding="xs">
          <ReceiptPhoto path={receipt.photoPath} onLoadPhoto={onLoadPhoto} />
        </Card>

        <Card withBorder padding="md">
          <Stack gap="md">
            {/* Settled once a transaction has been matched: the match was made
                on this amount, and the bank's copy may agree with it too. */}
            <SegmentedControl
              fullWidth
              value={direction}
              onChange={(value) => setDirection(value as typeof direction)}
              disabled={existing !== null}
              data={[
                { label: 'Spent', value: 'spent' },
                { label: 'Refunded', value: 'refunded' },
              ]}
            />

            <AmountInput
              label="Total"
              value={total}
              onChange={changeTotal}
              disabled={existing !== null}
              required
            />

            <TextInput
              label="Merchant"
              value={merchant}
              onChange={(event) => setMerchant(event.currentTarget.value)}
            />

            <DateInput
              label="Date"
              value={date}
              onChange={(event) => setDate(event.currentTarget.value)}
              disabled={existing !== null}
              required
            />
          </Stack>
        </Card>

        {matches.length > 0 && (
          <Alert
            color="yellow"
            variant="light"
            title="This may already be entered"
          >
            <Stack gap="sm">
              <Text size="sm">
                If it is one of these, saving it as new would count the purchase
                twice. Pick it, and this will update its splits instead.
              </Text>
              {matches.map((match) => (
                <Group key={match.id} justify="space-between" wrap="nowrap">
                  <Stack gap={0} style={{ minWidth: 0 }}>
                    <Text size="sm" lineClamp={1}>
                      {match.merchant || '(no merchant)'}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {match.date}
                      {fromBank(match) && ', seen by the bank'}
                    </Text>
                  </Stack>
                  <Button
                    size="compact-sm"
                    type="button"
                    style={{ flexShrink: 0 }}
                    onClick={() => adopt(match)}
                  >
                    Same purchase
                  </Button>
                </Group>
              ))}
            </Stack>
          </Alert>
        )}

        {existing && (
          <Alert variant="light" title="Updating a transaction already entered">
            <Stack align="flex-start" gap="sm">
              <Text size="sm">
                <Amount cents={existing.amountCents} /> on {existing.date}
                {existing.merchant && ` at ${existing.merchant}`}. Change how it
                is split below, or save it as it is.
              </Text>
              <Button
                size="compact-sm"
                variant="subtle"
                type="button"
                onClick={() => setExisting(null)}
              >
                Not this one
              </Button>
            </Stack>
          </Alert>
        )}

        <SplitRows budgets={budgets} state={splitRows} />

        {/* Beside the button that caused it: the form is long enough that the
            top of it is off screen by now. */}
        {error && (
          <Alert color="red" title="Could not save" variant="light">
            {error}
          </Alert>
        )}

        <Button type="submit" disabled={!canSave} loading={busy}>
          {hasNext ? 'Save and next' : 'Save'}
        </Button>

        <Button
          variant="subtle"
          onClick={hasNext ? onNext : onBack}
          type="button"
          disabled={busy}
        >
          {hasNext ? 'Skip for now' : 'Back to receipts'}
        </Button>

        {/* Two taps, because there is no getting the photo back. */}
        {confirmingDiscard ? (
          <Group grow>
            <Button
              color="red"
              type="button"
              disabled={busy}
              onClick={() => void discard()}
            >
              Delete the photo
            </Button>
            <Button
              variant="default"
              type="button"
              disabled={busy}
              onClick={() => setConfirmingDiscard(false)}
            >
              Keep it
            </Button>
          </Group>
        ) : (
          <Button
            variant="subtle"
            color="red"
            type="button"
            disabled={busy}
            onClick={() => setConfirmingDiscard(true)}
          >
            Discard receipt
          </Button>
        )}
      </Stack>
    </form>
  )
}
