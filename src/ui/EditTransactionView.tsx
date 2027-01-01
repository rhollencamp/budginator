import { useState } from 'react'
import { Alert, Button, Card, Stack, Text, TextInput } from '@mantine/core'
import { formatAmountInput, parseAmount } from '../budget/money'
import type { Budget, ImportedTransaction, Transaction } from '../budget/types'
import { Amount } from './Amount'
import { AmountInput } from './AmountInput'
import { DateInput } from './DateInput'
import { SplitRows } from './SplitRows'
import { useSplitRows } from './useSplitRows'

interface EditTransactionViewProps {
  transaction: Transaction
  budgets: readonly Budget[]
  /** The bank row this came from, if any. */
  linkedImport?: ImportedTransaction
  onSave: (input: {
    id: string
    date: string
    merchant: string
    amountCents: number
    splits: { budgetId: string; amountCents: number; note: string }[]
  }) => Promise<string | null>
  onDelete: (id: string) => Promise<string | null>
  onDone: () => void
}

export function EditTransactionView({
  transaction,
  budgets,
  linkedImport,
  onSave,
  onDelete,
  onDone,
}: EditTransactionViewProps) {
  const [date, setDate] = useState(transaction.date)
  const [merchant, setMerchant] = useState(transaction.merchant)
  const [amount, setAmount] = useState(
    formatAmountInput(transaction.amountCents),
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const totalCents = parseAmount(amount)

  const splitRows = useSplitRows(totalCents, () =>
    transaction.splits.map((split) => ({
      budgetId: split.budgetId,
      amount: formatAmountInput(split.amountCents),
      note: split.note,
    })),
  )
  const canSave = splitRows.ready && !busy

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (totalCents === null) return

    setBusy(true)
    const failure = await onSave({
      id: transaction.id,
      date,
      merchant,
      amountCents: totalCents,
      splits: splitRows.splits,
    })
    setBusy(false)

    if (failure) setError(failure)
    else onDone()
  }

  const remove = async () => {
    setBusy(true)
    const failure = await onDelete(transaction.id)
    setBusy(false)

    if (failure) setError(failure)
    else onDone()
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        {error && (
          <Alert color="red" title="Could not save" variant="light">
            {error}
          </Alert>
        )}

        {linkedImport && (
          <Alert
            color="yellow"
            variant="light"
            title="Linked to a bank transaction"
            icon={<span aria-hidden="true">⚠</span>}
          >
            <Text size="sm">
              The bank recorded <Amount cents={linkedImport.amountCents} /> on{' '}
              <span style={{ whiteSpace: 'nowrap' }}>{linkedImport.date}</span>
              {linkedImport.merchant && ` at ${linkedImport.merchant}`}.
              Changing the total or the date here will make the two disagree —
              split it across budgets instead.
            </Text>
          </Alert>
        )}

        <Card withBorder padding="md">
          <Stack gap="md">
            <AmountInput
              label="Total"
              description="Negative for spending, positive for money in"
              value={amount}
              onChange={setAmount}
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
              required
            />
          </Stack>
        </Card>

        <SplitRows budgets={budgets} state={splitRows} />

        <Button type="submit" disabled={!canSave} loading={busy}>
          Save
        </Button>

        <Button variant="subtle" onClick={onDone} type="button">
          Cancel
        </Button>

        <Button
          variant="subtle"
          color="red"
          onClick={remove}
          type="button"
          disabled={busy}
        >
          Delete transaction
        </Button>
      </Stack>
    </form>
  )
}
