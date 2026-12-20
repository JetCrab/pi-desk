import type { ReactNode } from 'react'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@client/l4_foundation/ui/shadcn/select'
import { useL2PiSettingsText } from '../l2-pi-settings-locale'

export function L2PiSettingsSelect({
  id,
  label,
  icon,
  value,
  options,
  disabled,
  onChange
}: {
  id?: string
  label: string
  icon?: ReactNode
  value: string
  options: readonly { value: string; label: string }[]
  disabled?: boolean
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (typeof next === 'string') onChange(next)
      }}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        className={cn(
          'min-w-0',
          icon
            ? 'max-w-full @max-[23rem]/mcp:gap-1 @max-[23rem]/mcp:px-1.5 @max-[23rem]/mcp:[&>svg]:hidden'
            : 'w-full'
        )}
      >
        {icon}
        <SelectValue className="min-w-0">
          <span className="truncate">
            {options.find((option) => option.value === value)?.label ?? value}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        positionerClassName="z-[125]"
        alignItemWithTrigger={false}
        align="start"
        className="w-max max-w-[min(24rem,90vw)]"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="[&_span]:whitespace-normal [&_span]:break-all"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function L2PiSettingsError({
  message,
  id
}: {
  message: string | null | undefined
  id?: string
}): React.JSX.Element | null {
  const t = useL2PiSettingsText()
  return message ? (
    <p id={id} role="alert" className="break-words text-sm text-destructive">
      {t(message)}
    </p>
  ) : null
}
