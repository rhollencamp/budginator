import {
  ActionIcon,
  Alert,
  Button,
  Card,
  Group,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import type { Budget } from '../budget/types'
import { Amount } from './Amount'
import { AmountInput } from './AmountInput'
import { BudgetSelect } from './BudgetSelect'
import type { SplitRowsState } from './useSplitRows'

interface SplitRowsProps {
  budgets: readonly Budget[]
  state: SplitRowsState
}

/** The split editor's rows, and what they still leave unaccounted for. */
export function SplitRows({ budgets, state }: SplitRowsProps) {
  const { rows, remainder, update, add, remove, addRemainderToLast } = state

  return (
    <>
      <Group justify="space-between" align="center">
        <Text fw={600}>Split across budgets</Text>
        <Button variant="light" size="xs" onClick={add} type="button">
          Add split
        </Button>
      </Group>

      {rows.map((row) => (
        <Card key={row.key} withBorder padding="sm">
          <Stack gap="sm">
            <Group justify="space-between" wrap="nowrap" align="flex-end">
              <BudgetSelect
                budgets={budgets}
                value={row.budgetId}
                onChange={(value) => update(row.key, { budgetId: value })}
                flex={1}
                required
              />
              <ActionIcon
                variant="subtle"
                color="red"
                size="lg"
                aria-label="Remove this split"
                onClick={() => remove(row.key)}
              >
                ×
              </ActionIcon>
            </Group>

            <AmountInput
              label="Amount"
              value={row.amount}
              onChange={(value) => update(row.key, { amount: value })}
              required
            />

            <TextInput
              label="Note"
              placeholder="Optional"
              value={row.note}
              onChange={(event) =>
                update(row.key, { note: event.currentTarget.value })
              }
            />
          </Stack>
        </Card>
      ))}

      {/* The splits have to account for the transaction exactly, or the
          budgets stop adding up to the money that left the account. The
          remainder is in cents, so there is no tolerance and no rounding:
          either it is zero or the save is refused. */}
      {remainder !== null && remainder !== 0 && (
        <Alert color="yellow" variant="light" title="Splits do not add up">
          <Group gap="xs">
            <Text size="sm">
              <Amount cents={remainder} /> is still unaccounted for.
            </Text>
            {rows.length > 0 && (
              <Button
                size="compact-xs"
                variant="subtle"
                type="button"
                onClick={addRemainderToLast}
              >
                Add it to the last split
              </Button>
            )}
          </Group>
        </Alert>
      )}
    </>
  )
}
