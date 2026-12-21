import { useId, useLayoutEffect, useRef, useState } from 'react'
import { PluginDialog, PluginInput, PluginPopover } from '@jetcrab/pi-desk-sdk/react/base'
import { modelLabel, type ModelCatalog } from './browser-settings-data.js'

type ModelProps = {
  models: ModelCatalog
  value: string
  label: string
  disabled: boolean
  onChange(value: string): void
}

export function ModelValue({
  models,
  value
}: Pick<ModelProps, 'models' | 'value'>): React.JSX.Element {
  const provider = models.get(value)?.provider
  return (
    <span className="sa-model-value" title={value || undefined}>
      {modelLabel(models, value)}
      {provider && <small>{provider}</small>}
    </span>
  )
}

function ModelChoices({
  models,
  value,
  label,
  onChange
}: Omit<ModelProps, 'disabled'>): React.JSX.Element {
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const term = query.trim().toLowerCase()
  const options = ['', ...models.keys()].filter((key) =>
    `${modelLabel(models, key)} ${key}`.toLowerCase().includes(term)
  )
  const [active, setActive] = useState(() => Math.max(0, options.indexOf(value)))

  useLayoutEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active, term])

  return (
    <div className="sa-model-choices">
      <PluginInput
        autoFocus
        role="combobox"
        aria-label="搜索模型或提供商"
        aria-controls={id}
        aria-expanded="true"
        aria-autocomplete="list"
        aria-activedescendant={options.length ? `${id}-${active}` : undefined}
        placeholder="搜索模型或提供商"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || !options.length) return
          if (event.key === 'Enter') {
            event.preventDefault()
            onChange(options[active])
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            const step = event.key === 'ArrowDown' ? 1 : -1
            const index = (active + step + options.length) % options.length
            setActive(index)
          }
        }}
      />
      <div id={id} ref={list} role="listbox" aria-label={label}>
        {options.map((key, index) => (
          <div
            role="option"
            id={`${id}-${index}`}
            key={key}
            aria-selected={key === value}
            data-active={index === active}
            onMouseMove={() => setActive(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChange(key)}
          >
            <ModelValue models={models} value={key} />
            {key === value && <span aria-hidden="true">✓</span>}
          </div>
        ))}
      </div>
      {!options.length && <div role="status">没有匹配的模型</div>}
    </div>
  )
}

export function ModelPicker({
  models,
  label,
  value,
  disabled,
  onChange
}: ModelProps): React.JSX.Element {
  const [placement, setPlacement] = useState<'top' | 'bottom' | 'dialog' | null>(null)
  const choices = placement && (
    <ModelChoices
      label={label}
      models={models}
      value={value}
      onChange={(key) => {
        setPlacement(null)
        onChange(key)
      }}
    />
  )
  return (
    <>
      <PluginPopover
        open={placement === 'top' || placement === 'bottom'}
        side={placement === 'top' ? 'top' : 'bottom'}
        className="sa-model-popup"
        onOpenChange={(open, details) => {
          if (!open) return setPlacement(null)
          if (window.matchMedia('(max-width: 40rem)').matches) return setPlacement('dialog')
          const top = details.trigger?.getBoundingClientRect().top ?? 0
          setPlacement(top > window.innerHeight / 2 ? 'top' : 'bottom')
        }}
        trigger={
          <button
            type="button"
            className="sa-model"
            aria-label={`${label}：${modelLabel(models, value)} ${models.get(value)?.provider ?? ''}`}
            disabled={disabled}
          >
            <ModelValue models={models} value={value} />
            {!disabled && (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m7 9 5 5 5-5" />
              </svg>
            )}
          </button>
        }
      >
        {placement !== 'dialog' && choices}
      </PluginPopover>
      {placement === 'dialog' && (
        <PluginDialog open title={label} onOpenChange={() => setPlacement(null)}>
          {choices}
        </PluginDialog>
      )}
    </>
  )
}
