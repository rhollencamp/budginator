import { useEffect, useState } from 'react'
import { Image } from '@mantine/core'

interface ReceiptThumbnailProps {
  path: string
  onLoadPhoto: (path: string) => Promise<string>
}

/**
 * Enough of a receipt to recognise it by in a list. A failure just leaves the
 * space blank: the card still opens, and that screen can say what went wrong.
 */
export function ReceiptThumbnail({ path, onLoadPhoto }: ReceiptThumbnailProps) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    onLoadPhoto(path).then(
      (loaded) => current && setUrl(loaded),
      () => undefined,
    )
    return () => {
      current = false
    }
  }, [path, onLoadPhoto])

  return (
    <div style={{ width: 56, height: 72, flexShrink: 0 }}>
      {url && (
        <Image src={url} alt="" w={56} h={72} radius="sm" loading="lazy" />
      )}
    </div>
  )
}
