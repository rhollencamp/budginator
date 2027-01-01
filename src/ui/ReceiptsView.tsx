import { useState } from 'react'
import {
  Alert,
  Button,
  Card,
  FileButton,
  Group,
  Stack,
  Text,
} from '@mantine/core'
import type { Receipt } from '../budget/types'
import { ReceiptThumbnail } from './ReceiptThumbnail'

interface ReceiptsViewProps {
  receipts: readonly Receipt[]
  onAdd: (photo: File) => Promise<string | null>
  onLoadPhoto: (path: string) => Promise<string>
  onEnter: (receiptId: string) => void
}

/**
 * The receipt queue: photograph now, enter later.
 *
 * Taking the photo asks for nothing else, because it happens at a till. What
 * the receipt was for is worked out on the next screen, whenever there is
 * time, by whoever gets to it.
 */
export function ReceiptsView({
  receipts,
  onAdd,
  onLoadPhoto,
  onEnter,
}: ReceiptsViewProps) {
  // Photos not yet on the queue. One that fails to upload stays here to be
  // tried again — a photo from the camera is not saved anywhere else.
  const [pending, setPending] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (photos: File[]) => {
    setPending(photos)
    setError(null)
    setUploading(true)

    let left = photos
    while (left.length > 0) {
      const failure = await onAdd(left[0])
      if (failure) {
        setError(failure)
        break
      }
      left = left.slice(1)
      setPending(left)
    }

    setUploading(false)
  }

  const waiting = pending.length > 0

  return (
    <Stack gap="md">
      {error && waiting && (
        <Alert color="red" title="Could not add the receipt" variant="light">
          <Stack align="flex-start" gap="sm">
            <Text size="sm">{error}</Text>
            {pending.length > 1 && (
              <Text size="sm">{pending.length} photos are still to go.</Text>
            )}
            <Group gap="xs">
              <Button size="xs" onClick={() => void upload(pending)}>
                Try again
              </Button>
              {/* Only the one that failed: a photo that cannot be read would
                  otherwise hold up the good ones behind it. */}
              <Button
                size="xs"
                variant="subtle"
                color="red"
                onClick={() => void upload(pending.slice(1))}
              >
                {pending.length > 1 ? 'Skip this photo' : 'Discard photo'}
              </Button>
            </Group>
          </Stack>
        </Alert>
      )}

      <Group grow>
        <FileButton
          accept="image/*"
          capture="environment"
          onChange={(photo) => photo && void upload([photo])}
        >
          {(props) => (
            <Button
              {...props}
              loading={uploading}
              // A new photo would replace the ones still waiting to go.
              disabled={waiting && !uploading}
            >
              Take photo
            </Button>
          )}
        </FileButton>

        <FileButton
          accept="image/*"
          multiple
          onChange={(photos) => photos.length > 0 && void upload(photos)}
        >
          {(props) => (
            <Button {...props} variant="light" disabled={waiting || uploading}>
              Choose photos
            </Button>
          )}
        </FileButton>
      </Group>

      {receipts.length === 0 ? (
        <Alert title="Nothing waiting" variant="light">
          Photograph a receipt and it will wait here until somebody has time to
          enter it.
        </Alert>
      ) : (
        <>
          <Group justify="space-between">
            <Text fw={600}>Waiting to be entered ({receipts.length})</Text>
            <Button
              size="xs"
              variant="light"
              onClick={() => onEnter(receipts[0].id)}
            >
              Start with the oldest
            </Button>
          </Group>

          {receipts.map((receipt) => (
            <Card key={receipt.id} withBorder padding="sm">
              <Group wrap="nowrap">
                <ReceiptThumbnail
                  path={receipt.photoPath}
                  onLoadPhoto={onLoadPhoto}
                />
                <Text size="sm" flex={1}>
                  Added {receipt.capturedOn}
                </Text>
                <Button
                  size="xs"
                  variant="light"
                  aria-label={`Enter receipt added ${receipt.capturedOn}`}
                  onClick={() => onEnter(receipt.id)}
                >
                  Enter
                </Button>
              </Group>
            </Card>
          ))}
        </>
      )}
    </Stack>
  )
}
