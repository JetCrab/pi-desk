import { useRef, useState } from 'react'
import {
  PluginButton,
  PluginConfirmDialog,
  PluginDialog,
  PluginSelect
} from '@jetcrab/pi-desk-sdk/react/base'
import {
  newProfileDraft,
  validateDraft,
  type ContextSettingsController,
  type ProfileDraft
} from './l2-context-settings-biz.js'
import { AmountField, Icon } from './l2-context-settings-controls.js'

function rangeLabel(profiles: ProfileDraft[], index: number): string {
  const max = profiles[index]!.maxContextK
  if (max === null) return index === 0 ? '全部模型' : '其他模型'
  return index === 0 ? `≤ ${max}k` : `${profiles[index - 1]!.maxContextK}k–${max}k`
}

function RangesDialog({
  settings,
  onClose
}: {
  settings: ContextSettingsController
  onClose(added: boolean): void
}): React.JSX.Element {
  const original = settings.draft.profiles
  const fallback = original.at(-1)!
  const [ranges, setRanges] = useState(() => original.slice(0, -1))
  const [removing, setRemoving] = useState<ProfileDraft | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const validation = validateDraft({ ...settings.draft, profiles: [...ranges, fallback] })
  const originalIndex = (range: ProfileDraft): number =>
    original.findIndex((item) => item.key === range.key)

  function remove(range: ProfileDraft): void {
    setRanges(ranges.filter((item) => item.key !== range.key))
    setRemoving(null)
  }

  function apply(): void {
    if (!validation.settings) {
      setSubmitted(true)
      requestAnimationFrame(() =>
        list.current?.querySelector<HTMLInputElement>('[aria-invalid=true]')?.focus()
      )
      return
    }
    const last = ranges.at(-1)
    const added = last && originalIndex(last) < 0 ? last : undefined
    const selected = added ?? ranges.find((item) => item.key === settings.profile.key) ?? fallback
    // 排序时按稳定的草稿 key 保留各范围自己的规则和当前选择。
    const sorted = ranges
      .map((item) => ({ ...item, maxContextK: String(Number(item.maxContextK)) }))
      .sort((a, b) => Number(a.maxContextK) - Number(b.maxContextK))
    settings.replaceProfiles([...sorted, fallback], selected.key)
    onClose(Boolean(added))
  }

  return (
    <PluginDialog
      open
      size="sm"
      title="管理模型容量范围"
      description="按上限从小到大匹配，未匹配或容量未知时使用默认规则。"
      onOpenChange={(open) => {
        if (!open) onClose(false)
      }}
      footer={
        <>
          <PluginButton onClick={() => onClose(false)}>取消</PluginButton>
          <PluginButton variant="primary" onClick={apply}>
            完成
          </PluginButton>
        </>
      }
    >
      <div ref={list} className="pi-desk-ctx-ranges">
        {ranges.length > 0 && (
          <div className="ctx-bound ctx-columns">
            <span>原范围</span>
            <span>容量上限</span>
          </div>
        )}
        {ranges.map((range, index) => {
          const oldIndex = originalIndex(range)
          const invalid = submitted && validation.issue?.profileKey === range.key
          return (
            <div className="ctx-bound" key={range.key}>
              <span>{oldIndex < 0 ? '新范围' : rangeLabel(original, oldIndex)}</span>
              <AmountField
                hideLabel
                label={`容量上限 ${index + 1}`}
                value={range.maxContextK!}
                invalid={invalid}
                onChange={(maxContextK) =>
                  setRanges(
                    ranges.map((item) => (item.key === range.key ? { ...item, maxContextK } : item))
                  )
                }
              />
              <PluginButton
                variant="ghost"
                className="ctx-trash"
                aria-label={`删除范围 ${index + 1}`}
                onClick={() => (oldIndex < 0 ? remove(range) : setRemoving(range))}
              >
                <Icon name="trash" />
              </PluginButton>
              {invalid && (
                <p className="ctx-error" role="alert">
                  {validation.error}
                </p>
              )}
            </div>
          )
        })}
        <PluginButton
          variant="ghost"
          disabled={ranges.length >= 19}
          onClick={() => {
            setRanges([...ranges, newProfileDraft()])
            requestAnimationFrame(() =>
              list.current?.querySelectorAll('input')[ranges.length]?.focus()
            )
          }}
        >
          <Icon name="plus" />
          添加范围
        </PluginButton>
      </div>
      <PluginConfirmDialog
        open={removing !== null}
        title={
          removing ? `删除 ${rangeLabel(original, originalIndex(removing))} 范围？` : '删除范围？'
        }
        description="仅移除这个范围的配置。对应模型将使用下一个适用范围；保存后生效。"
        confirmLabel="删除范围"
        tone="danger"
        onConfirm={() => {
          if (removing) remove(removing)
        }}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
      />
    </PluginDialog>
  )
}

export function ProfileRanges({
  settings,
  finish,
  onAdded
}: {
  settings: ContextSettingsController
  finish(): boolean
  onAdded(): void
}): React.JSX.Element {
  const [managing, setManaging] = useState(false)
  const { profiles } = settings.draft
  const options = profiles.map((item, index) => ({
    value: String(item.key),
    label: rangeLabel(profiles, index)
  }))
  const select = (value: string | null): void => {
    if (value && finish()) settings.selectProfile(Number(value))
  }
  return (
    <div className="ctx-row ctx-range">
      <span className="ctx-label">上下文容量</span>
      <div className="ctx-options" role="group" aria-label="模型上下文容量">
        {options.map(({ value, label }) => (
          <PluginButton
            key={value}
            variant="ghost"
            aria-pressed={value === String(settings.profile.key)}
            onClick={() => select(value)}
          >
            {label}
          </PluginButton>
        ))}
      </div>
      <PluginSelect
        className="ctx-select"
        label={<span className="ctx-hidden">模型上下文容量</span>}
        options={options}
        value={String(settings.profile.key)}
        onValueChange={select}
      />
      <PluginButton
        variant="ghost"
        onClick={() => {
          if (finish()) setManaging(true)
        }}
      >
        <Icon name="settings" />
        管理范围
      </PluginButton>
      {managing && (
        <RangesDialog
          settings={settings}
          onClose={(added) => {
            setManaging(false)
            if (added) onAdded()
          }}
        />
      )}
    </div>
  )
}
