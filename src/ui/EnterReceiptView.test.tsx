import { describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor, within } from '../test/render'
import { EnterReceiptView } from './EnterReceiptView'
import type { Budget, Transaction } from '../budget/types'

const budgets: Budget[] = [
  {
    id: 'groceries',
    name: 'Groceries',
    icon: '🛒',
    amountCents: 50000,
    startDate: '2024-01-01',
  },
  {
    id: 'gifts',
    name: 'Gifts',
    icon: '🎁',
    amountCents: 10000,
    startDate: '2024-01-01',
  },
]

const recorded: Transaction = {
  id: 't1',
  date: '2024-03-07',
  merchant: 'SUPERMARKET #12',
  amountCents: -4210,
  splits: [
    { id: 's1', budgetId: 'groceries', amountCents: -4210, note: 'weekly' },
  ],
}

function setup(transactions: Transaction[] = []) {
  const onSave = vi.fn().mockResolvedValue(null)
  const onDiscard = vi.fn().mockResolvedValue(null)
  const onNext = vi.fn()

  render(
    <EnterReceiptView
      receipt={{ id: 'r1', photoPath: 'r1.jpg', capturedOn: '2024-03-05' }}
      hasNext
      budgets={budgets}
      transactions={transactions}
      imported={[]}
      onLoadPhoto={vi.fn().mockResolvedValue('blob:photo')}
      onSave={onSave}
      onDiscard={onDiscard}
      onNext={onNext}
      onBack={vi.fn()}
    />,
  )

  return { user: userEvent.setup(), onSave, onDiscard, onNext }
}

const total = () => screen.getByLabelText(/^total/i)
const save = () => screen.getByRole('button', { name: 'Save and next' })

async function pick(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
  name: RegExp,
) {
  const select = screen.getAllByPlaceholderText('Pick a budget')[index]
  await user.click(select)

  // Every split has its own Select listing the same budgets, so the option is
  // looked up inside this one's dropdown.
  const dropdown = document.getElementById(
    select.getAttribute('aria-controls') ?? '',
  )
  if (!dropdown) throw new Error('the dropdown did not open')
  await user.click(within(dropdown).getByText(name))
}

describe('EnterReceiptView', () => {
  it('saves plain figures as spending, dated the day of the photo', async () => {
    const { user, onSave, onNext } = setup()

    await user.type(total(), '42.10')
    await pick(user, 0, /groceries/i)
    await user.click(save())

    await waitFor(() => expect(onNext).toHaveBeenCalled())
    expect(onSave).toHaveBeenCalledWith({
      receiptId: 'r1',
      transactionId: null,
      date: '2024-03-05',
      merchant: '',
      amountCents: -4210,
      splits: [{ budgetId: 'groceries', amountCents: -4210, note: '' }],
    })
  })

  it('saves a refund as money in', async () => {
    const { user, onSave } = setup()

    await user.click(screen.getByText('Refunded'))
    await user.type(total(), '5')
    await pick(user, 0, /gifts/i)
    await user.click(save())

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0]).toMatchObject({
      amountCents: 500,
      splits: [{ budgetId: 'gifts', amountCents: 500 }],
    })
  })

  it('splits across budgets, and refuses while they do not add up', async () => {
    const { user, onSave } = setup()

    await user.type(total(), '42.10')
    await pick(user, 0, /groceries/i)

    const first = screen.getByLabelText(/^amount/i)
    await user.clear(first)
    await user.type(first, '30')
    expect(save()).toBeDisabled()

    // The new row arrives holding the rest.
    await user.click(screen.getByRole('button', { name: 'Add split' }))
    await pick(user, 1, /gifts/i)
    await user.click(save())

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0].splits).toMatchObject([
      { budgetId: 'groceries', amountCents: -3000 },
      { budgetId: 'gifts', amountCents: -1210 },
    ])
  })

  it('updates a transaction already entered rather than adding another', async () => {
    const { user, onSave } = setup([recorded])

    await user.type(total(), '42.10')
    await user.click(
      await screen.findByRole('button', { name: 'Same purchase' }),
    )
    await user.click(save())

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave).toHaveBeenCalledWith({
      receiptId: 'r1',
      transactionId: 't1',
      date: '2024-03-07',
      merchant: 'SUPERMARKET #12',
      amountCents: -4210,
      splits: [{ budgetId: 'groceries', amountCents: -4210, note: 'weekly' }],
    })
  })

  it('goes back to a new transaction when the match was wrong', async () => {
    const { user, onSave } = setup([recorded])

    await user.type(total(), '42.10')
    await user.click(
      await screen.findByRole('button', { name: 'Same purchase' }),
    )
    await user.click(screen.getByRole('button', { name: 'Not this one' }))
    await user.click(save())

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0].transactionId).toBeNull()
  })

  it('stays put and says why when the save is refused', async () => {
    const { user, onSave, onNext } = setup()
    onSave.mockResolvedValue('this receipt has already been dealt with')

    await user.type(total(), '42.10')
    await pick(user, 0, /groceries/i)
    await user.click(save())

    expect(await screen.findByText(/already been dealt with/i)).toBeVisible()
    expect(onNext).not.toHaveBeenCalled()
  })

  it('asks before deleting a photo unentered', async () => {
    const { user, onDiscard } = setup()

    await user.click(screen.getByRole('button', { name: 'Discard receipt' }))
    expect(onDiscard).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Delete the photo' }))
    await waitFor(() => expect(onDiscard).toHaveBeenCalledWith('r1'))
  })
})
