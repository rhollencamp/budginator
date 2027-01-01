import { describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '../test/render'
import { ReceiptsView } from './ReceiptsView'

function setup(onAdd = vi.fn().mockResolvedValue(null)) {
  const { container } = render(
    <ReceiptsView
      receipts={[]}
      onAdd={onAdd}
      onLoadPhoto={vi.fn()}
      onEnter={vi.fn()}
    />,
  )
  const chooser = container.querySelector<HTMLInputElement>('input[multiple]')
  if (!chooser) throw new Error('no file input')

  return { user: userEvent.setup(), onAdd, chooser }
}

const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' })

describe('ReceiptsView', () => {
  it('uploads each photo chosen', async () => {
    const { user, onAdd, chooser } = setup()
    const photos = [photo('a.jpg'), photo('b.jpg')]

    await user.upload(chooser, photos)

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(2))
    expect(onAdd.mock.calls.map(([sent]) => sent)).toEqual(photos)
  })

  it('keeps a photo that failed, and sends only what is left', async () => {
    const onAdd = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('no connection')
      .mockResolvedValue(null)
    const { user, chooser } = setup(onAdd)
    const [a, b, c] = [photo('a.jpg'), photo('b.jpg'), photo('c.jpg')]

    await user.upload(chooser, [a, b, c])
    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(4))
    expect(onAdd.mock.calls.map(([sent]) => sent)).toEqual([a, b, b, c])
    await waitFor(() =>
      expect(screen.queryByText('no connection')).not.toBeInTheDocument(),
    )
  })
})
