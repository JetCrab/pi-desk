import { useId, useRef, useState } from 'react'
import type { BrowserPluginHost, BrowserSettingsPageTarget } from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginActionRow,
  PluginAlert,
  PluginButton,
  PluginConfirmDialog,
  PluginLoadingState,
  PluginScroll,
  PluginSpinner,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import {
  useContextSettings,
  type ContextSettingsController,
  type RuleDraft
} from './l2-context-settings-biz.js'
import {
  AmountField,
  Icon,
  SectionHeading,
  SettingRow,
  Toggle,
  type Editor,
  type RowEditor
} from './l2-context-settings-controls.js'
import { ProfileRanges } from './l2-context-settings-ranges.js'
import { CONTEXT_SETTINGS_STYLES } from './l2-context-settings-styles.js'

function RuleSummary({ rules }: { rules: RuleDraft[] }): React.JSX.Element {
  if (!rules.length) return <span>暂无规则，不会自动忽略</span>
  return (
    <>
      {rules.slice(0, 3).map(({ currentK, projectedK }, index) => (
        <span className="ctx-condition" key={index}>
          {currentK && (
            <span>
              当前用量 <b>≥ {currentK}k</b>
            </span>
          )}
          {projectedK && (
            <span>
              {currentK && <span className="ctx-and">且</span>}忽略后预计 <b>≤ {projectedK}k</b>
            </span>
          )}
        </span>
      ))}
      {rules.length > 3 && <small>共 {rules.length} 条规则</small>}
    </>
  )
}

function RuleFields({ settings }: { settings: ContextSettingsController }): React.JSX.Element {
  const { rules } = settings.profile
  const issue = settings.issue?.field
  const list = useRef<HTMLDivElement>(null)
  return (
    <>
      <div className="ctx-rules" ref={list}>
        {!rules.length && <p>没有触发规则，此范围不会自动忽略过程。</p>}
        {rules.map((rule, index) => (
          <div className="ctx-rule" key={index}>
            <AmountField
              label="当前用量"
              name={`规则 ${index + 1} 当前用量`}
              operator="≥"
              value={rule.currentK}
              invalid={issue === `current-${index}` || issue === `rule-${index}`}
              onChange={(currentK) => settings.updateRule(index, { currentK })}
            />
            <span>{rule.currentK && rule.projectedK ? '且' : ''}</span>
            <AmountField
              label="忽略后预计"
              name={`规则 ${index + 1} 忽略后预计用量`}
              operator="≤"
              value={rule.projectedK}
              invalid={issue === `projected-${index}`}
              onChange={(projectedK) => settings.updateRule(index, { projectedK })}
            />
            <PluginButton
              variant="ghost"
              className="ctx-trash"
              aria-label={`移除规则 ${index + 1}`}
              onClick={() => settings.removeRule(index)}
            >
              <Icon name="trash" />
            </PluginButton>
          </div>
        ))}
      </div>
      <PluginActionRow align="between">
        <PluginButton
          variant="ghost"
          disabled={rules.length >= 50}
          onClick={() => {
            settings.addRule()
            requestAnimationFrame(() =>
              list.current?.lastElementChild?.querySelector('input')?.focus()
            )
          }}
        >
          <Icon name="plus" />
          添加规则
        </PluginButton>
        <small>留空表示不限 · 1k = 1,000 tokens</small>
      </PluginActionRow>
    </>
  )
}

interface SectionProps {
  settings: ContextSettingsController
  editor: RowEditor
  finish(): boolean
}

function ProcessSettings({ settings, editor, finish }: SectionProps): React.JSX.Element {
  const { profile, draft } = settings
  const issue = settings.issue?.field
  const [expanded, setExpanded] = useState(false)
  return (
    <section aria-label="过程忽略">
      <SectionHeading
        icon="layers"
        label="自动忽略过程"
        description="省略较早的思考和工具输出，保留对话正文与结论。"
        checked={draft.enabled}
        onChange={(enabled) => {
          if (!finish()) return
          setExpanded(false)
          settings.setEnabled(enabled)
        }}
      />
      {!draft.enabled && (
        <div className="ctx-paused">
          已暂停，原有规则保留。
          <PluginButton
            variant="ghost"
            aria-expanded={expanded}
            onClick={() => {
              if (finish()) setExpanded(!expanded)
            }}
          >
            {expanded ? '收起规则' : '查看规则'}
          </PluginButton>
        </div>
      )}
      {(draft.enabled || expanded) && (
        <div className="ctx-panel">
          <ProfileRanges settings={settings} finish={finish} onAdded={() => editor.open('rules')} />
          <SettingRow
            id="rules"
            label="触发规则"
            editor={editor}
            note={profile.rules.length > 1 ? '满足任一条' : undefined}
            summary={<RuleSummary rules={profile.rules} />}
          >
            <RuleFields settings={settings} />
          </SettingRow>
          <SettingRow
            id="keep"
            label="保留过程"
            editor={editor}
            summary={
              <>
                最近 <b>{profile.keepRecentUserTurns} 轮</b> 的过程，最多{' '}
                <b>{profile.processBudgetK}k</b>
              </>
            }
          >
            <div className="ctx-pair">
              <AmountField
                label="最近对话轮数"
                unit="轮"
                value={profile.keepRecentUserTurns}
                invalid={issue === 'keepRecentUserTurns'}
                onChange={(keepRecentUserTurns) => settings.updateProfile({ keepRecentUserTurns })}
              />
              <AmountField
                label="过程用量上限"
                value={profile.processBudgetK}
                invalid={issue === 'processBudgetK'}
                onChange={(processBudgetK) => settings.updateProfile({ processBudgetK })}
              />
            </div>
          </SettingRow>
          <SettingRow
            id="checkpoint"
            label="记录进展"
            editor={editor}
            summary={
              profile.checkpointEnabled ? (
                <>
                  用量达到 <b>{profile.checkpointK}k</b> 时，忽略前先记录任务进展
                </>
              ) : (
                '关闭'
              )
            }
          >
            <div className="ctx-checkpoint">
              用量达到
              <AmountField
                label="记录进展触发用量"
                hideLabel
                value={profile.checkpointK}
                invalid={issue === 'checkpointK'}
                disabled={!profile.checkpointEnabled}
                onChange={(checkpointK) => settings.updateProfile({ checkpointK })}
              />
              时
              <Toggle
                label="忽略前记录进展"
                checked={profile.checkpointEnabled}
                onChange={(checkpointEnabled) => settings.updateProfile({ checkpointEnabled })}
              />
            </div>
            <p>任务中触发忽略时，先记录当前进展。</p>
          </SettingRow>
        </div>
      )}
    </section>
  )
}

function ImageSettings({ settings, editor, finish }: SectionProps): React.JSX.Element {
  const { imageBudget: image } = settings.draft
  const issue = settings.issue?.field
  const section = useRef<HTMLElement>(null)
  return (
    <section ref={section} aria-label="图片整理">
      <SectionHeading
        icon="image"
        label="自动整理图片"
        description="发送时省略较早的图片，原图和聊天记录不变。"
        checked={image.enabled}
        onChange={(enabled) => {
          if (!finish()) return
          settings.updateImageBudget({ enabled })
          if (enabled)
            requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'nearest' }))
        }}
      />
      {image.enabled && (
        <>
          <div className="ctx-panel">
            <SettingRow
              id="size"
              label="图片总量"
              editor={editor}
              summary={
                <>
                  超过 <b>{image.triggerMiB} MiB</b> 时，尽量降至 <b>{image.targetMiB} MiB</b>
                </>
              }
            >
              <div className="ctx-pair">
                <AmountField
                  label="触发大小"
                  unit="MiB"
                  value={image.triggerMiB}
                  invalid={issue === 'triggerMiB'}
                  onChange={(triggerMiB) => settings.updateImageBudget({ triggerMiB })}
                />
                <AmountField
                  label="目标大小"
                  unit="MiB"
                  value={image.targetMiB}
                  invalid={issue === 'targetMiB'}
                  onChange={(targetMiB) => settings.updateImageBudget({ targetMiB })}
                />
              </div>
            </SettingRow>
            <SettingRow
              id="history"
              label="保留历史图片"
              editor={editor}
              summary={
                <>
                  同时在最近 <b>{image.keepAssistantTurns} 轮</b> 有效回复和最近{' '}
                  <b>{image.keepTextTurns} 轮</b> 正文回复内
                </>
              }
            >
              <div className="ctx-pair">
                <AmountField
                  label="最近有效回复"
                  unit="轮"
                  value={image.keepAssistantTurns}
                  invalid={issue === 'keepAssistantTurns'}
                  onChange={(keepAssistantTurns) =>
                    settings.updateImageBudget({ keepAssistantTurns })
                  }
                />
                <AmountField
                  label="最近正文回复"
                  unit="轮"
                  value={image.keepTextTurns}
                  invalid={issue === 'keepTextTurns'}
                  onChange={(keepTextTurns) => settings.updateImageBudget({ keepTextTurns })}
                />
              </div>
              <p>有效回复包含正文或工具调用。只保留两个范围的交集，再按目标大小从旧到新省略。</p>
            </SettingRow>
          </div>
          <p className="ctx-hint">
            <Icon name="info" />
            新图片本身超过触发大小时，会停止发送并提示分批提交。
          </p>
        </>
      )}
    </section>
  )
}

export function ContextIgnoreSettingsPage({
  target,
  host,
  signal
}: {
  target: BrowserSettingsPageTarget
  host: BrowserPluginHost
  signal: AbortSignal
}): React.JSX.Element {
  const settings = useContextSettings(target, host, signal)
  const formId = useId()
  const form = useRef<HTMLFormElement>(null)
  const [active, setActive] = useState<Editor | null>(null)
  const [restore, setRestore] = useState(false)

  // 切换前先处理当前行的错误，避免收起后无法定位无效字段。
  function finish(): boolean {
    if (settings.issue) {
      form.current?.querySelector<HTMLInputElement>('[aria-invalid=true]')?.focus()
      return false
    }
    setActive(null)
    return true
  }
  const editor: RowEditor = {
    active,
    error: settings.issue?.message,
    open(key) {
      if (!finish()) return
      setActive(key)
      requestAnimationFrame(() => {
        const group = form.current?.querySelector('.ctx-open')
        group
          ?.querySelector<HTMLElement>('input:enabled, button:enabled')
          ?.focus({ preventScroll: true })
        group?.scrollIntoView({ block: 'nearest' })
      })
    },
    finish() {
      if (!finish()) return
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLButtonElement>(`[data-editor="${active}"]`)?.focus()
      )
    }
  }
  return (
    <PluginSurface className="pi-desk-ctx-settings" data-pi-desk-ctx-settings="">
      <style>{CONTEXT_SETTINGS_STYLES}</style>
      <PluginScroll
        className="ctx-scroll"
        viewportClassName="ctx-viewport"
        aria-label="上下文忽略设置"
      >
        <PluginLoadingState
          loading={settings.loading && !settings.loaded}
          error={!settings.loaded ? settings.error : null}
          onRetry={settings.reload}
        >
          <form
            id={formId}
            ref={form}
            inert={settings.loading || settings.saving}
            aria-busy={settings.loading || settings.saving}
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              if (finish()) settings.save()
            }}
            onKeyDown={(event) => {
              if (!active || event.nativeEvent.isComposing) return
              if (
                event.key === 'Escape' ||
                (event.key === 'Enter' && event.target instanceof HTMLInputElement)
              ) {
                event.stopPropagation()
                event.preventDefault()
                editor.finish()
              }
            }}
          >
            {settings.error && <PluginAlert tone="error">{settings.error}</PluginAlert>}
            <ProcessSettings settings={settings} editor={editor} finish={finish} />
            <ImageSettings settings={settings} editor={editor} finish={finish} />
          </form>
        </PluginLoadingState>
      </PluginScroll>
      {settings.loaded && (
        <PluginActionRow className="ctx-footer">
          <PluginButton
            variant="ghost"
            disabled={settings.saving || settings.loading}
            onClick={() => setRestore(true)}
          >
            <Icon name="reset" />
            恢复推荐
          </PluginButton>
          <a
            className="ctx-help"
            href="https://pidesk.dev/docs/context/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="使用说明"
            title="使用说明"
          >
            <Icon name="help" />
            <span>使用说明</span>
          </a>
          <PluginActionRow className="ctx-actions">
            {settings.dirty && (
              <>
                <small>未保存</small>
                <PluginButton
                  disabled={settings.saving}
                  onClick={() => {
                    setActive(null)
                    settings.cancel()
                  }}
                >
                  撤销修改
                </PluginButton>
              </>
            )}
            <PluginButton
              variant="primary"
              type="submit"
              form={formId}
              disabled={!settings.dirty || settings.saving || settings.loading}
              aria-busy={settings.saving}
              aria-label="保存设置"
            >
              {settings.saving ? <PluginSpinner /> : '保存设置'}
            </PluginButton>
          </PluginActionRow>
        </PluginActionRow>
      )}
      <PluginConfirmDialog
        open={restore}
        title="恢复全部推荐设置？"
        description="过程忽略和图片整理都将恢复推荐值，当前修改会被替换。点击保存后才会生效。"
        confirmLabel="恢复推荐"
        onConfirm={() => {
          setActive(null)
          settings.restoreRecommended()
          setRestore(false)
        }}
        onOpenChange={setRestore}
      />
      <PluginConfirmDialog
        open={settings.leaveOpen}
        title="放弃未保存的更改？"
        confirmLabel="放弃更改"
        tone="danger"
        onConfirm={() => settings.finishLeave(true)}
        onOpenChange={(open) => {
          if (!open) settings.finishLeave(false)
        }}
      />
    </PluginSurface>
  )
}
