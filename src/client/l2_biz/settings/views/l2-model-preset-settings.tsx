'use client'

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  CircleOffIcon,
  EllipsisIcon,
  GripVerticalIcon,
  PlusIcon,
  Trash2Icon
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  L2ModelOption,
  L2ModelPreset
} from '@common/l2_biz/model-settings/l2-model-settings-contract'
import {
  L4AppDialogRoot,
  L4AppDialogContent,
  L4AppDialogHeader,
  L4AppDialogTitle,
  L4AppDialogBody,
  L4AppDialogFooter
} from '@client/l4_foundation/ui/l4-app-dialog'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList
} from '@client/l4_foundation/ui/shadcn/command'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L2_MODEL_PRESET_COLORS, pickL2ModelPresetColor } from '../l2-model-preset-colors'
import { Field, FixedSelect, formatModelCapacity } from './l2-model-settings-form'
import { L2ModelProviderMark } from './l2-model-provider-mark'

const THINKING_LABELS = {
  off: 'thinkingOff',
  minimal: 'thinkingMinimal',
  low: 'thinkingLow',
  medium: 'thinkingMedium',
  high: 'thinkingHigh',
  xhigh: 'thinkingXhigh',
  max: 'thinkingMax'
} as const

interface Props {
  presets: L2ModelPreset[]
  models: L2ModelOption[]
  onChange: (presets: L2ModelPreset[]) => void
}

function modelKey(model: L2ModelOption | L2ModelPreset): string {
  return JSON.stringify([model.provider, model.modelId])
}
function presetKey(preset: L2ModelPreset): string {
  return JSON.stringify([preset.provider, preset.modelId, preset.thinkingLevel])
}
function presetFor(model: L2ModelOption, presets: L2ModelPreset[]): L2ModelPreset {
  const levels = model.thinkingLevels.filter(
    (level) => !presets.some((p) => modelKey(p) === modelKey(model) && p.thinkingLevel === level)
  )
  return {
    provider: model.provider,
    modelId: model.modelId,
    thinkingLevel: levels.includes('high') ? 'high' : (levels[0] ?? model.thinkingLevels[0]),
    color: pickL2ModelPresetColor(presets)
  }
}

function ModelName({
  model,
  preset
}: {
  model?: L2ModelOption
  preset: L2ModelPreset
}): React.JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-left">
      <L2ModelProviderMark provider={preset.provider} />
      <span className="grid min-w-0 gap-0.5 whitespace-normal wrap-anywhere">
        <span className="font-medium">{model?.name || preset.modelId}</span>
        <span className="text-xs font-normal text-muted-foreground">{preset.provider}</span>
      </span>
    </span>
  )
}

function ModelChoice({
  models,
  preset,
  onChange,
  newPreset = false
}: {
  models: L2ModelOption[]
  preset: L2ModelPreset
  onChange: (model: L2ModelOption) => void
  newPreset?: boolean
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [open, setOpen] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const model = models.find((m) => modelKey(m) === modelKey(preset))
  return (
    <>
      <Button
        type="button"
        variant={newPreset ? 'outline' : 'ghost'}
        className={cn(
          'min-w-0 justify-between px-2 py-1.5',
          !newPreset && 'col-span-2 @[34rem]/presets:col-span-1'
        )}
        onClick={() => setOpen(true)}
        aria-label={`${t(newPreset ? 'presetModelNew' : 'presetModel')}：${model?.name ?? preset.modelId}`}
      >
        <ModelName model={model} preset={preset} />
        <ChevronsUpDownIcon className="text-muted-foreground" />
      </Button>
      <L4AppDialogRoot open={open} onOpenChange={setOpen}>
        <L4AppDialogContent
          initialFocus={search}
          backdropClassName="z-[110]"
          finalFocus
          className="h-[31rem] max-w-[30rem]"
        >
          <L4AppDialogHeader className="px-4 pt-4 pr-12 pb-2">
            <L4AppDialogTitle>{t('modelPresetPick')}</L4AppDialogTitle>
          </L4AppDialogHeader>
          <Command
            label={t('modelSearch')}
            loop
            className="min-h-0 flex-1 gap-2 bg-transparent px-2 pb-2"
          >
            <CommandInput
              ref={search}
              placeholder={t('modelLibrarySearch')}
              aria-label={t('modelSearch')}
              className="min-h-9"
            />
            <CommandList className="min-h-0 max-h-none flex-1">
              <CommandEmpty>{t('accountNoModels')}</CommandEmpty>
              {models.map((item) => (
                <CommandItem
                  key={modelKey(item)}
                  value={modelKey(item)}
                  keywords={[item.name, item.modelId, item.provider]}
                  data-checked={model === item}
                  onSelect={() => {
                    setOpen(false)
                    onChange(item)
                  }}
                  className="min-h-14 px-3 py-2 [&>svg:last-child]:ml-0"
                >
                  <L2ModelProviderMark provider={item.provider} />
                  <span className="grid min-w-0 flex-1 wrap-anywhere">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.provider} · {item.modelId}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatModelCapacity(item.contextWindow)}
                  </span>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </L4AppDialogContent>
      </L4AppDialogRoot>
    </>
  )
}

function ColorOptions({
  value,
  onChange,
  inline = false
}: {
  value: string | null
  onChange: (color: string | null) => void
  inline?: boolean
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const colors: Array<{ value: L2ModelPreset['color']; label: string }> = [
    ...L2_MODEL_PRESET_COLORS.map((c) => ({ value: c.value, label: t(c.label) })),
    { value: null, label: t('presetColorNone') }
  ]
  if (value && !colors.some((c) => c.value === value.toLowerCase()))
    colors.unshift({ value, label: t('presetColorCustom') })
  return (
    <div className={inline ? 'flex flex-wrap gap-1' : 'grid grid-cols-3 gap-1'}>
      {colors.map((c) => (
        <Button
          key={c.value ?? 'none'}
          type="button"
          size="icon"
          variant="ghost"
          aria-label={c.label}
          title={c.label}
          aria-pressed={(value?.toLowerCase() ?? null) === (c.value?.toLowerCase() ?? null)}
          onClick={() => onChange(c.value)}
        >
          {c.value ? (
            <span className="size-4 rounded-full" style={{ backgroundColor: c.value }} />
          ) : (
            <CircleOffIcon />
          )}
        </Button>
      ))}
    </div>
  )
}

export function ModelPresetDialog({
  models,
  presets,
  fixed = false,
  onClose,
  onAdd
}: {
  models: L2ModelOption[]
  presets: L2ModelPreset[]
  fixed?: boolean
  onClose: () => void
  onAdd: (preset: L2ModelPreset) => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [draft, setDraft] = useState(() => presetFor(models[0], presets))
  const model = models.find((item) => modelKey(item) === modelKey(draft))
  const duplicate = presets.some((p) => presetKey(p) === presetKey(draft))
  return (
    <L4AppDialogRoot
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <L4AppDialogContent finalFocus>
        <L4AppDialogHeader className="border-b px-5 py-4 pr-12">
          <L4AppDialogTitle>{t('addModelPreset')}</L4AppDialogTitle>
        </L4AppDialogHeader>
        <L4AppDialogBody>
          <div className="grid gap-4 p-5">
            {fixed ? (
              <ModelName model={model} preset={draft} />
            ) : (
              <div className="grid gap-1.5">
                <span className="font-medium">{t('modelsHeading')}</span>
                <ModelChoice
                  models={models}
                  preset={draft}
                  newPreset
                  onChange={(next) => setDraft({ ...presetFor(next, presets), color: draft.color })}
                />
              </div>
            )}
            <Field label={t('thinkingLevel')}>
              <FixedSelect
                allowEmpty={false}
                ariaLabel={t('presetThinkingNew')}
                value={draft.thinkingLevel}
                options={(model?.thinkingLevels ?? []).map((level) => ({
                  value: level,
                  label: t(THINKING_LABELS[level])
                }))}
                onChange={(value) =>
                  setDraft({ ...draft, thinkingLevel: value as L2ModelPreset['thinkingLevel'] })
                }
              />
            </Field>
            <div className="grid gap-1.5">
              <span className="font-medium">{t('presetColor')}</span>
              <ColorOptions
                inline
                value={draft.color}
                onChange={(color) => setDraft({ ...draft, color })}
              />
            </div>
            {duplicate ? (
              <p role="alert" className="text-sm text-destructive">
                {t('modelPresetExists')}
              </p>
            ) : null}
          </div>
        </L4AppDialogBody>
        <L4AppDialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel', { ns: 'common' })}
          </Button>
          <Button disabled={!model || duplicate} onClick={() => onAdd(draft)}>
            {t('presetAdd')}
          </Button>
        </L4AppDialogFooter>
      </L4AppDialogContent>
    </L4AppDialogRoot>
  )
}

const columns =
  'grid min-w-0 items-center gap-x-1 grid-cols-[1.75rem_minmax(0,1fr)_auto_2rem] @[34rem]/presets:grid-cols-[2rem_minmax(0,1fr)_7rem_4.5rem_2rem] @[42rem]/presets:gap-x-3 @[42rem]/presets:px-2'

function SortablePreset({
  presets,
  models,
  index,
  onChange
}: {
  presets: L2ModelPreset[]
  models: L2ModelOption[]
  index: number
  onChange: Props['onChange']
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const toast = useL4AppToast()
  const preset = presets[index]
  const model = models.find((m) => modelKey(m) === modelKey(preset))
  const [colorsOpen, setColorsOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: presetKey(preset) })
  function change(next: L2ModelPreset): void {
    if (presets.some((item, i) => i !== index && presetKey(item) === presetKey(next))) {
      toast.error(t('modelPresetExists'))
      return
    }
    onChange(presets.map((item, i) => (i === index ? next : item)))
  }
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition
      }}
      className={cn(
        columns,
        'relative border-b bg-background py-2',
        isDragging && 'z-10 opacity-80 shadow-lg'
      )}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        ref={setActivatorNodeRef}
        title={t('presetDrag')}
        aria-label={t('presetDrag')}
        className="row-span-2 touch-none cursor-grab text-muted-foreground active:cursor-grabbing @[34rem]/presets:row-span-1"
        {...attributes}
        {...listeners}
      >
        <GripVerticalIcon />
      </Button>
      <ModelChoice
        models={models}
        preset={preset}
        onChange={(item) =>
          change({
            ...preset,
            provider: item.provider,
            modelId: item.modelId,
            thinkingLevel: item.thinkingLevels.includes(preset.thinkingLevel)
              ? preset.thinkingLevel
              : item.thinkingLevels[0]
          })
        }
      />
      <div className="col-start-2 flex min-w-0 items-center pl-2 @[34rem]/presets:col-auto @[34rem]/presets:pl-0">
        <span className="shrink-0 text-xs text-muted-foreground @[34rem]/presets:hidden">
          {t('thinkingLevel')}
        </span>
        <FixedSelect
          className="max-w-28 border-transparent bg-transparent shadow-none hover:bg-muted"
          value={preset.thinkingLevel}
          options={(model?.thinkingLevels ?? []).map((level) => ({
            value: level,
            label: t(THINKING_LABELS[level])
          }))}
          ariaLabel={t('presetThinking')}
          allowEmpty={false}
          onChange={(value) =>
            change({ ...preset, thinkingLevel: value as L2ModelPreset['thinkingLevel'] })
          }
        />
      </div>
      <Popover open={colorsOpen} onOpenChange={setColorsOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              aria-label={t('presetColorLabel')}
              className="justify-self-start px-1 @[34rem]/presets:px-2"
            >
              {preset.color ? (
                <span className="size-4 rounded-full" style={{ backgroundColor: preset.color }} />
              ) : (
                <CircleOffIcon />
              )}
              <ChevronDownIcon className="text-muted-foreground" />
            </Button>
          }
        />
        <PopoverContent positionerClassName="z-[120]" className="w-auto gap-0 p-2">
          <ColorOptions
            value={preset.color}
            onChange={(color) => {
              setColorsOpen(false)
              change({ ...preset, color })
            }}
          />
        </PopoverContent>
      </Popover>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="col-start-4 row-span-2 row-start-1 text-muted-foreground @[34rem]/presets:col-auto @[34rem]/presets:row-auto"
              aria-label={t('modelPresetActions', { name: model?.name || preset.modelId })}
            >
              <EllipsisIcon />
            </Button>
          }
        />
        <PopoverContent positionerClassName="z-[120]" align="end" className="w-48 gap-1 p-1">
          <Button
            variant="ghost"
            className="justify-start"
            disabled={index === 0}
            onClick={() => {
              setMenuOpen(false)
              onChange(arrayMove(presets, index, index - 1))
            }}
          >
            <ArrowUpIcon />
            {t('presetMoveUp')}
          </Button>
          <Button
            variant="ghost"
            className="justify-start"
            disabled={index === presets.length - 1}
            onClick={() => {
              setMenuOpen(false)
              onChange(arrayMove(presets, index, index + 1))
            }}
          >
            <ArrowDownIcon />
            {t('presetMoveDown')}
          </Button>
          <Button
            variant="ghost"
            className="justify-start text-destructive hover:text-destructive"
            onClick={() => onChange(presets.filter((_, i) => i !== index))}
          >
            <Trash2Icon />
            {t('presetDelete')}
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export function L2ModelPresetSettings({ presets, models, onChange }: Props): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [adding, setAdding] = useState(false)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const ids = presets.map(presetKey)
  return (
    <div className="@container/presets p-4 sm:px-7 sm:py-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold">{t('modelPresets')}</h3>
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
          {presets.length}
        </span>
        <Button className="ml-auto" disabled={!models.length} onClick={() => setAdding(true)}>
          <PlusIcon />
          {t('modelPresetNew')}
        </Button>
      </div>
      {!presets.length ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t('presetEmpty')}</p>
      ) : (
        <>
          <div
            className={cn(
              columns,
              'hidden min-h-8 rounded-t-lg border-b bg-muted text-xs text-muted-foreground @[34rem]/presets:grid [&>span]:pl-2'
            )}
          >
            <span />
            <span>{t('modelsHeading')}</span>
            <span>{t('thinkingLevel')}</span>
            <span>{t('presetColor')}</span>
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return
              const from = ids.indexOf(String(active.id)),
                to = ids.indexOf(String(over.id))
              if (from >= 0 && to >= 0) onChange(arrayMove(presets, from, to))
            }}
          >
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
              {ids.map((id, index) => (
                <SortablePreset
                  key={id}
                  presets={presets}
                  models={models}
                  index={index}
                  onChange={onChange}
                />
              ))}
            </SortableContext>
          </DndContext>
        </>
      )}
      {adding && models.length > 0 ? (
        <ModelPresetDialog
          models={models}
          presets={presets}
          onClose={() => setAdding(false)}
          onAdd={(preset) => {
            onChange([...presets, preset])
            setAdding(false)
          }}
        />
      ) : null}
    </div>
  )
}
