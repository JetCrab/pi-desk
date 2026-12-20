import { useId, type ReactNode } from 'react'
import { PluginButton, PluginCheckbox, PluginInput } from '@jetcrab/pi-desk-sdk/react/base'

const icons = {
  layers: <path d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5" />,
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8" cy="8" r="1.5" />
      <path d="m21 15-5-5L5 21" />
    </>
  ),
  edit: <path d="m15 5 4 4M4 16 17 3a2.8 2.8 0 0 1 4 4L8 20l-5 1z" />,
  settings: <path d="M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 3v6m9 0v6M6 15v6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />,
  reset: <path d="M3 4v6h6M3 10a9 9 0 1 1 1 7" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-9v.5" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01" />
    </>
  )
}

export function Icon({ name }: { name: keyof typeof icons }): React.JSX.Element {
  return (
    <svg
      className="ctx-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  )
}

interface ToggleProps {
  label: string
  checked: boolean
  onChange(checked: boolean): void
}

export function Toggle({ label, checked, onChange }: ToggleProps): React.JSX.Element {
  return (
    <PluginCheckbox
      role="switch"
      className="ctx-switch"
      checked={checked}
      aria-label={label}
      onChange={(event) => onChange(event.target.checked)}
    />
  )
}

export function SectionHeading({
  icon,
  description,
  ...toggle
}: ToggleProps & {
  icon: 'layers' | 'image'
  description: string
}): React.JSX.Element {
  return (
    <div className="ctx-heading">
      <span className="ctx-symbol">
        <Icon name={icon} />
      </span>
      <h3>{toggle.label}</h3>
      <p>{description}</p>
      <Toggle {...toggle} />
    </div>
  )
}

export function AmountField({
  label,
  name = label,
  value,
  unit = 'k',
  operator,
  hideLabel,
  disabled,
  invalid,
  onChange
}: {
  label: string
  name?: string
  value: string
  unit?: 'k' | '轮' | 'MiB'
  operator?: '≥' | '≤'
  hideLabel?: boolean
  disabled?: boolean
  invalid?: boolean
  onChange(value: string): void
}): React.JSX.Element {
  return (
    <label className="ctx-field">
      {!hideLabel && <span>{label}</span>}
      <span className="ctx-amount">
        {operator && value && <span aria-hidden="true">{operator}</span>}
        <PluginInput
          className="ctx-input"
          inputMode={unit === '轮' ? 'numeric' : 'decimal'}
          value={value}
          placeholder={operator ? '不限' : undefined}
          disabled={disabled}
          aria-label={`${name}（${unit}）`}
          aria-invalid={invalid}
          onChange={(event) => onChange(event.target.value.trim())}
        />
        {(!operator || value) && <span aria-hidden="true">{unit}</span>}
      </span>
    </label>
  )
}

export type Editor = 'rules' | 'keep' | 'checkpoint' | 'size' | 'history'

export interface RowEditor {
  active: Editor | null
  error?: string
  open(key: Editor): void
  finish(): void
}

export function SettingRow({
  editor,
  id,
  label,
  note,
  summary,
  children
}: {
  editor: RowEditor
  id: Editor
  label: string
  note?: string
  summary: ReactNode
  children: ReactNode
}): React.JSX.Element {
  const summaryId = useId()
  const title = (
    <span className="ctx-label">
      {label}
      {note && <small>{note}</small>}
    </span>
  )
  if (editor.active === id) {
    return (
      <div className="ctx-row ctx-open" role="group" aria-label={label}>
        {title}
        <div className="ctx-editor">
          {children}
          {editor.error && (
            <p className="ctx-error" role="alert">
              {editor.error}
            </p>
          )}
        </div>
        <PluginButton onClick={editor.finish}>完成</PluginButton>
      </div>
    )
  }
  return (
    <PluginButton
      variant="ghost"
      className="ctx-row"
      data-editor={id}
      aria-label={`编辑${label}`}
      aria-describedby={summaryId}
      onClick={() => editor.open(id)}
    >
      {title}
      <span className="ctx-summary" id={summaryId}>
        {summary}
      </span>
      <Icon name="edit" />
    </PluginButton>
  )
}
