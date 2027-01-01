import { useEffect, useState } from 'react'
import { Button, Center, Image, Loader, Stack, Text } from '@mantine/core'

interface ReceiptPhotoProps {
  path: string
  /** Turns a stored path into something an image can load. */
  onLoadPhoto: (path: string) => Promise<string>
}

/**
 * A receipt's photo, in a box it scrolls within. Receipts are long and thin,
 * and at full height the form it is being read for would be a screen away.
 */
export function ReceiptPhoto({ path, onLoadPhoto }: ReceiptPhotoProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [enlarged, setEnlarged] = useState(false)

  useEffect(() => {
    let current = true
    onLoadPhoto(path).then(
      (loaded) => current && setUrl(loaded),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [path, onLoadPhoto, attempt])

  if (failed) {
    return (
      <Stack align="center" gap="xs" py="md">
        <Text size="sm" c="dimmed">
          Could not load the photo.
        </Text>
        <Button
          size="xs"
          variant="light"
          onClick={() => {
            setUrl(null)
            setFailed(false)
            setAttempt((count) => count + 1)
          }}
        >
          Try again
        </Button>
      </Stack>
    )
  }

  if (!url) {
    return (
      <Center h="45svh">
        <Loader />
      </Center>
    )
  }

  return (
    <Stack gap="xs">
      <div style={{ height: '45svh', overflow: 'auto' }}>
        <Image
          src={url}
          alt="Receipt"
          w={enlarged ? '200%' : '100%'}
          maw="none"
          onError={() => setFailed(true)}
        />
      </div>
      <Button
        size="xs"
        variant="subtle"
        onClick={() => setEnlarged((value) => !value)}
      >
        {enlarged ? 'Fit to width' : 'Enlarge'}
      </Button>
    </Stack>
  )
}
