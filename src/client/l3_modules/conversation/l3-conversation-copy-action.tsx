'use client'

import { CheckIcon, CopyIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { MessageAction } from '@client/l4_foundation/ui/ai-elements/message'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import styles from './l3-conversation-messages.module.css'

const MESSAGE_COPY_FEEDBACK_MS = 1500

export function MessageCopyAction({
  text,
  copyLabel,
  alwaysVisible = false
}: {
  text: string | (() => string)
  copyLabel?: string
  alwaysVisible?: boolean
}): React.JSX.Element | null {
  const { t } = useTranslation('conversation')
  const toast = useL4AppToast()
  const [copied, setCopied] = useState(false)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
    }
  }, [])

  const handleCopy = useCallback(async (): Promise<void> => {
    let succeeded = false
    try {
      succeeded = await copyL4BrowserText(typeof text === 'string' ? text : text())
    } catch {
      succeeded = false
    }
    if (!succeeded) {
      toast.error(t('messageCopyFailed'))
      return
    }

    setCopied(true)
    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
    resetTimerRef.current = window.setTimeout(() => {
      resetTimerRef.current = null
      setCopied(false)
    }, MESSAGE_COPY_FEEDBACK_MS)
  }, [text, toast, t])

  if (typeof text === 'string' && !text.trim()) return null

  const label = copied ? t('copied') : (copyLabel ?? t('copyMessage'))
  return (
    <MessageAction
      tooltip={label}
      label={label}
      size="icon-sm"
      className={cn(!alwaysVisible && styles.messageCopyAction, 'text-muted-foreground')}
      onClick={() => void handleCopy()}
    >
      {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
    </MessageAction>
  )
}
