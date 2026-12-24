'use client'

import { createContext, useCallback, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useStickToBottomContext } from 'use-stick-to-bottom'
import { L4ImageViewer, type L4ImageViewerSlide } from '@client/l4_foundation/ui/l4-image-viewer'
import styles from './l3-conversation-image-gallery.module.css'

export const L3ConversationOpenImage = createContext<((trigger: HTMLButtonElement) => void) | null>(
  null
)

interface GalleryPreview {
  slides: L4ImageViewerSlide[]
  index: number
  trigger: HTMLButtonElement
}

export function L3ConversationImageGallery({
  children
}: {
  children: ReactNode
}): React.JSX.Element {
  const { t } = useTranslation('conversation')
  const { contentRef } = useStickToBottomContext()
  const [preview, setPreview] = useState<GalleryPreview | null>(null)
  const open = useCallback(
    (trigger: HTMLButtonElement): void => {
      const content = contentRef.current
      if (!content) return

      // 打开时按正文顺序固定本次列表。相同地址可出现多次，按点击的节点定位。
      const slides: L4ImageViewerSlide[] = []
      let index = -1
      for (const image of content.querySelectorAll<HTMLImageElement>('img[data-chat-image]')) {
        if (!image.complete || !image.naturalWidth) continue
        if (trigger.contains(image)) index = slides.length
        slides.push({ src: image.currentSrc, alt: image.alt })
      }
      if (index >= 0) setPreview({ slides, index, trigger })
    },
    [contentRef]
  )

  return (
    <L3ConversationOpenImage value={open}>
      {children}
      {preview && (
        <L4ImageViewer
          mode="modal"
          open
          className={styles.gallery}
          slides={preview.slides}
          index={preview.index}
          ariaLabel={t('chatImagePreview')}
          onClose={() => {
            setPreview(null)
            preview.trigger.focus({ preventScroll: true })
          }}
        />
      )}
    </L3ConversationOpenImage>
  )
}
