'use client'

import {
  ArrowLeftIcon,
  DatabaseIcon,
  ChevronDownIcon,
  CopyIcon,
  EllipsisIcon,
  SearchIcon,
  LogInIcon,
  PlusIcon,
  StarIcon,
  Trash2Icon
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  L2AccountModelSelection,
  L2ModelAccount,
  L2ModelSettingsGetResponse,
  L2ModelOption,
  L2ModelPreset,
  L2ModelProviderConfig,
  L2ModelReplacement
} from '@common/l2_biz/model-settings/l2-model-settings-contract'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { L2ModelCatalogDialog } from './l2-model-catalog'
import { L2ModelProviderMark } from './l2-model-provider-mark'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { useL4ConfirmDialog } from '@client/l4_foundation/ui/l4-confirm-dialog'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { ModelPresetDialog } from './l2-model-preset-settings'
import { copyL2ModelId, type L2ModelSettingsBiz } from '../l2-model-settings-biz'
import {
  emptyL2ModelProvider,
  useL2ModelProviderSettings,
  type ModelInputState
} from '../hooks/l2-use-model-provider-settings'
import { L2ModelEditor } from './l2-model-editor'
import { L2ModelServiceDialog } from './l2-model-service-dialog'
import { useL2ModelAuth } from '../hooks/l2-use-model-auth'
import { L2ModelAuthDialog } from './l2-model-auth-dialog'
import { L2AccountModelPicker } from './l2-account-model-picker'
import { L2AccountModelDetails } from './l2-account-model-details'
import { L2ModelServiceGroup } from './l2-model-service-group'

interface Props {
  biz: L2ModelSettingsBiz
  connectionReady: boolean
  providers: L2ModelProviderConfig[]
  accounts: L2ModelAccount[]
  accountModels: L2AccountModelSelection[]
  onAccountModelsChange: (models: L2AccountModelSelection[]) => void
  onRefreshAccounts: () => Promise<L2ModelSettingsGetResponse>
  savedModels: L2ModelOption[]
  savedProviders: L2ModelProviderConfig[]
  presets: L2ModelPreset[]
  resetVersion: number
  onChange: (providers: L2ModelProviderConfig[], replacements: L2ModelReplacement[]) => void
  onPresetsChange: (presets: L2ModelPreset[]) => void
  onInputState: (state: ModelInputState) => void
  onServiceDirtyChange: (dirty: boolean) => void
}

export function L2ModelProviderSettings({
  biz,
  connectionReady,
  providers,
  accounts,
  accountModels,
  onAccountModelsChange,
  onRefreshAccounts,
  savedModels,
  savedProviders,
  presets,
  resetVersion,
  onChange,
  onPresetsChange,
  onInputState,
  onServiceDirtyChange
}: Props): React.JSX.Element {
  const { t } = useTranslation('settings')
  const { confirm, dialog } = useL4ConfirmDialog()
  const toast = useL4AppToast()
  const [accountSelection, setAccountSelection] = useState<{
    provider: string
    modelId: string
  } | null>(null)
  const [pickerProvider, setPickerProvider] = useState<string | null>(null)
  const [accountMobileDetail, setAccountMobileDetail] = useState(false)
  const [visitedAccountKeys, setVisitedAccountKeys] = useState<Set<string>>(() => new Set())
  const auth = useL2ModelAuth(connectionReady, async (provider, isCurrent) => {
    await onRefreshAccounts()
    if (isCurrent()) setPickerProvider(provider)
  })
  const state = useL2ModelProviderSettings(providers, onChange, onInputState, resetVersion)
  const { selection, mobileDetail, query, setQuery, modelKeys, serviceIndex, newService } = state
  const groups = useRef(new Map<number, HTMLElement>())
  const rows = useRef(new Map<string, HTMLButtonElement>())
  const [presetOpen, setPresetOpen] = useState(false)
  const [addingService, setAddingService] = useState(false)
  const [modelMenu, setModelMenu] = useState(false)
  const [catalog, setCatalog] = useState<{ provider: string; query: string } | null>(null)
  const [accountQuery, setAccountQuery] = useState('')
  const selectedAccountRef =
    accountModels.find(
      (ref) =>
        ref.provider === accountSelection?.provider && ref.modelId === accountSelection?.modelId
    ) ?? (providers.some((provider) => provider.models.length) ? undefined : accountModels[0])
  const selectedAccount = accounts.find(
    (account) => account.provider === selectedAccountRef?.provider
  )
  const selectedAccountModel = selectedAccount?.models.find(
    (model) => model.modelId === selectedAccountRef?.modelId
  )
  const accountActive = Boolean(selectedAccountRef)
  const selectedProvider = !accountActive && selection ? providers[selection.providerIndex] : null
  const selectedModel =
    !accountActive && selection ? selectedProvider?.models[selection.modelIndex] : null
  const detailVisible = accountActive ? accountMobileDetail : mobileDetail && Boolean(selectedModel)
  const detailName = accountActive
    ? (selectedAccountModel?.name ?? selectedAccountRef?.modelId)
    : selectedModel?.name || selectedModel?.modelId || t('modelUnnamed')
  const serviceId =
    selectedAccountRef?.provider || selectedProvider?.provider || t('providerUnnamed')
  const detailId = selectedAccountRef?.modelId ?? selectedModel?.modelId
  const pickerAccount = accounts.find((account) => account.provider === pickerProvider)
  const groupIds = [
    ...new Set([
      ...providers.map((provider) => provider.provider),
      ...accounts.map((account) => account.provider),
      ...accountModels.map((model) => model.provider)
    ])
  ]
  const accountKey = (ref: { provider: string; modelId: string }): string =>
    `account:${ref.provider}:${ref.modelId}`
  const currentAccountKeys = new Set(accountModels.map(accountKey))
  const nextVisitedAccountKeys = new Set(
    [...visitedAccountKeys].filter((key) => currentAccountKeys.has(key))
  )
  if (selectedAccountRef) nextVisitedAccountKeys.add(accountKey(selectedAccountRef))
  if (
    nextVisitedAccountKeys.size !== visitedAccountKeys.size ||
    (selectedAccountRef && !visitedAccountKeys.has(accountKey(selectedAccountRef)))
  )
    setVisitedAccountKeys(nextVisitedAccountKeys)
  const [visitedModelKeys, setVisitedModelKeys] = useState<Set<string>>(() => new Set())
  const selectedModelKey = selection
    ? modelKeys[selection.providerIndex]?.[selection.modelIndex]
    : undefined
  const currentModelKeys = new Set(modelKeys.flat())
  const nextVisitedModelKeys = new Set(
    [...visitedModelKeys].filter((key) => currentModelKeys.has(key))
  )
  if (selectedModelKey) nextVisitedModelKeys.add(selectedModelKey)
  if (
    nextVisitedModelKeys.size !== visitedModelKeys.size ||
    (selectedModelKey && !visitedModelKeys.has(selectedModelKey))
  )
    setVisitedModelKeys(nextVisitedModelKeys)
  const availableModel = accountActive
    ? savedModels.find(
        (model) =>
          model.provider === selectedAccountRef?.provider &&
          model.modelId === selectedAccountRef.modelId
      )
    : selectedProvider &&
        selectedModel &&
        savedProviders.some(
          (provider) =>
            provider.provider === selectedProvider.provider &&
            provider.models.some((model) => model.modelId === selectedModel.modelId)
        )
      ? savedModels.find(
          (model) =>
            model.provider === selectedProvider.provider && model.modelId === selectedModel.modelId
        )
      : undefined

  async function removeModel(): Promise<void> {
    if (selectedAccountRef) {
      if (
        await confirm({
          title: t('accountRemoveTitle'),
          description: t('accountRemoveDescription', { name: detailName })
        })
      ) {
        onAccountModelsChange(accountModels.filter((ref) => ref !== selectedAccountRef))
        state.updateInputState(accountKey(selectedAccountRef), { dirty: false, invalid: false })
        setAccountSelection(null)
        setAccountMobileDetail(false)
      }
      return
    }
    if (!selection || !selectedModel) return
    if (
      await confirm({
        title: t('modelDeleteTitle'),
        description: t('modelDeleteDescription', {
          name: selectedModel.name || selectedModel.modelId || t('modelUnnamed')
        })
      })
    )
      state.deleteModel(selection.providerIndex, selection.modelIndex)
  }

  function back(): void {
    if (selectedAccountRef) {
      setAccountMobileDetail(false)
      window.requestAnimationFrame(() => {
        const row = rows.current.get(accountKey(selectedAccountRef))
        row?.scrollIntoView({ block: 'nearest' })
        row?.focus({ preventScroll: true })
      })
      return
    }
    state.backToList()
    window.requestAnimationFrame(() => {
      if (!selection) return
      const key = modelKeys[selection.providerIndex]?.[selection.modelIndex]
      groups.current.get(selection.providerIndex)?.scrollIntoView({ block: 'nearest' })
      rows.current.get(key)?.scrollIntoView({ block: 'nearest' })
      rows.current.get(key)?.focus({ preventScroll: true })
    })
  }

  function addAccountModels(modelIds: string[]): void {
    if (!pickerAccount) return
    const additions = modelIds
      .filter(
        (modelId) =>
          !accountModels.some(
            (ref) => ref.provider === pickerAccount.provider && ref.modelId === modelId
          ) &&
          !providers.some(
            (provider) =>
              provider.provider === pickerAccount.provider &&
              provider.models.some((model) => model.modelId === modelId)
          )
      )
      .map((modelId) => ({ provider: pickerAccount.provider, modelId, overrides: {} }))
    onAccountModelsChange([...accountModels, ...additions])
    if (additions.length) {
      setQuery('')
      setAccountSelection(additions[0])
      setAccountMobileDetail(true)
    }
    setPickerProvider(null)
  }

  async function logout(provider: string): Promise<void> {
    if (
      !(await confirm({
        title: t('accountLogoutTitle'),
        description: t('accountLogoutDescription', {
          name: accounts.find((account) => account.provider === provider)?.name ?? provider
        }),
        confirmLabel: t('accountLogout')
      }))
    )
      return
    try {
      await auth.logout(provider)
      await onRefreshAccounts()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t('accountLogoutFailed'))
    }
  }

  function openAccountModels(provider: string, initialQuery = ''): void {
    setAccountQuery(initialQuery)
    const account = accounts.find((account) => account.provider === provider)
    if (account?.loggedIn) setPickerProvider(provider)
    else auth.show(provider)
  }

  function existingIds(provider: string, exclude?: number): string[] {
    const custom = providers.find((item) => item.provider === provider)
    return [
      ...(custom?.models.filter((_, i) => i !== exclude).map((item) => item.modelId.trim()) ?? []),
      ...accountModels.filter((item) => item.provider === provider).map((item) => item.modelId)
    ]
  }
  function searchFromList(): void {
    const text = query.trim()
    const target = selectedProvider ?? providers[0]
    if (target) setCatalog({ provider: target.provider, query: text })
    else if (accounts.length)
      openAccountModels(
        selectedAccount?.provider ??
          accounts.find((item) => item.loggedIn)?.provider ??
          accounts[0].provider,
        text
      )
  }

  return (
    <section className="@container/models h-full min-h-0 overflow-hidden bg-background">
      <div className="grid h-full min-h-0 grid-cols-1 @[44rem]/models:grid-cols-[clamp(14.5rem,30%,17.5rem)_minmax(0,1fr)] @[44rem]/models:py-4 @[44rem]/models:pl-4 @[51rem]/models:py-5 @[51rem]/models:pl-5">
        <aside
          aria-label={t('providerList')}
          className={cn(
            'min-h-0 min-w-0 flex-col @[44rem]/models:flex @[44rem]/models:rounded-xl @[44rem]/models:bg-muted',
            detailVisible ? 'hidden' : 'flex'
          )}
        >
          <div className="relative shrink-0 p-3">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-[1.375rem] size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              maxLength={256}
              className="min-h-9 border-border bg-background pl-8.5"
              value={query}
              aria-label={t('modelSearch')}
              placeholder={t('modelLibrarySearch')}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="group/list pi-desk-chat-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 pb-1">
            {query.trim() && (providers.length || accounts.length) ? (
              <Button
                type="button"
                variant="ghost"
                className="mb-2 w-full justify-start text-muted-foreground"
                onClick={searchFromList}
              >
                <SearchIcon />
                <span className="truncate">{t('modelSearchMore', { query: query.trim() })}</span>
              </Button>
            ) : null}
            {groupIds.map((providerId) => {
              const providerIndex = providers.findIndex(
                (provider) => provider.provider === providerId
              )
              return (
                <L2ModelServiceGroup
                  key={providerId}
                  providerId={providerId}
                  custom={providers[providerIndex]}
                  account={accounts.find((account) => account.provider === providerId)}
                  accountModels={accountModels.filter((ref) => ref.provider === providerId)}
                  query={query}
                  modelKeys={modelKeys[providerIndex] ?? []}
                  selectedCustomIndex={
                    !accountActive && selection?.providerIndex === providerIndex
                      ? selection.modelIndex
                      : null
                  }
                  selectedAccountId={
                    selectedAccountRef?.provider === providerId ? selectedAccountRef.modelId : null
                  }
                  presets={presets}
                  onSelectCustom={(modelIndex) => {
                    setAccountSelection(null)
                    state.selectModel(providerIndex, modelIndex)
                  }}
                  onSelectAccount={(modelId) => {
                    setAccountSelection({ provider: providerId, modelId })
                    setAccountMobileDetail(true)
                    setVisitedAccountKeys(
                      (keys) => new Set([...keys, accountKey({ provider: providerId, modelId })])
                    )
                  }}
                  onCustomSettings={() => state.openService(providerIndex)}
                  onAddCustom={() => setCatalog({ provider: providerId, query: '' })}
                  onAddAccount={() => openAccountModels(providerId)}
                  onLogin={() => auth.show(providerId)}
                  onLogout={() => void logout(providerId)}
                  onGroupRef={(node) => {
                    if (providerIndex < 0) return
                    if (node) groups.current.set(providerIndex, node)
                    else groups.current.delete(providerIndex)
                  }}
                  onRowRef={(key, node) => {
                    if (node) rows.current.set(key, node)
                    else rows.current.delete(key)
                  }}
                />
              )
            })}
            {query.trim() && groupIds.length ? (
              <p
                role="status"
                className="px-3 py-6 text-center text-sm text-muted-foreground group-has-[section]/list:hidden"
              >
                {t('modelLibraryEmpty')}
              </p>
            ) : null}
            {!groupIds.length ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {t('providerEmpty')}
              </p>
            ) : null}
          </div>
          <div className="shrink-0 p-3">
            <Popover open={addingService} onOpenChange={setAddingService}>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-9 w-full bg-background shadow-xs"
                  >
                    <PlusIcon />
                    {t('modelAddProvider')}
                    <ChevronDownIcon />
                  </Button>
                }
              />
              <PopoverContent
                positionerClassName="z-[120]"
                className="w-[var(--anchor-width)] gap-1 p-1"
              >
                <Button
                  variant="ghost"
                  className="justify-start"
                  onClick={() => {
                    setAddingService(false)
                    state.openService(null)
                  }}
                >
                  <PlusIcon />
                  {t('accountCustomApi')}
                </Button>
                <Button
                  variant="ghost"
                  className="justify-start"
                  onClick={() => {
                    setAddingService(false)
                    setAccountQuery('')
                    auth.show()
                  }}
                >
                  <LogInIcon />
                  {t('accountLogin')}
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        </aside>

        <section
          aria-label={t('modelsHeading')}
          className={cn(
            '@container/model-detail min-h-0 min-w-0 flex-col @[44rem]/models:flex',
            detailVisible ? 'flex' : 'hidden'
          )}
        >
          {!accountActive && (!selectedModel || !selection) ? (
            <div className="flex flex-col items-center gap-3 p-6 text-sm text-muted-foreground">
              <DatabaseIcon className="size-6" />
              {t('selectModelToEdit')}
            </div>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                className="mt-2 ml-2 self-start text-muted-foreground @[44rem]/models:hidden"
                onClick={back}
              >
                <ArrowLeftIcon />
                {t('backModelList')}
              </Button>
              <div className="pi-desk-chat-scrollbar mx-auto min-h-0 w-full max-w-[43rem] flex-1 overflow-y-auto px-4 py-4 @[44rem]/models:pt-2 @[30rem]/model-detail:px-5 @[36rem]/model-detail:px-8">
                <div className="mb-6 flex items-center gap-2.5 @[30rem]/model-detail:mb-7 @[30rem]/model-detail:gap-3">
                  <L2ModelProviderMark provider={serviceId} large />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg leading-snug font-semibold text-balance wrap-anywhere @[30rem]/model-detail:text-xl">
                      {detailName}
                    </h3>
                    <p className="mt-0.5 text-[0.8125rem] wrap-anywhere text-muted-foreground">
                      {selectedAccount?.name ?? serviceId} ·{' '}
                      {accountActive
                        ? t(selectedAccount?.subscription ? 'accountSubscription' : 'modelAccount')
                        : t('accountCustomApi')}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="shadow-xs"
                      disabled={!availableModel}
                      aria-label={t('addModelPreset')}
                      title={t(availableModel ? 'addModelPreset' : 'saveBeforePreset')}
                      onClick={() => setPresetOpen(true)}
                    >
                      <StarIcon />
                      <span className="hidden @[32rem]/model-detail:inline">
                        {t('addModelPreset')}
                      </span>
                    </Button>
                    <Popover open={modelMenu} onOpenChange={setModelMenu}>
                      <PopoverTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground"
                            aria-label={t('modelActionsNamed', { name: detailName })}
                          >
                            <EllipsisIcon />
                          </Button>
                        }
                      />
                      <PopoverContent
                        align="end"
                        positionerClassName="z-[120]"
                        className="w-48 gap-1 p-1"
                      >
                        {detailId ? (
                          <Button
                            variant="ghost"
                            className="justify-start"
                            onClick={async () => {
                              setModelMenu(false)
                              if (await copyL2ModelId(detailId)) toast.success(t('modelIdCopied'))
                              else toast.error(t('modelIdCopyFailed'))
                            }}
                          >
                            <CopyIcon />
                            {t('modelCopyId')}
                          </Button>
                        ) : null}
                        {selectedProvider && selection ? (
                          <Button
                            variant="ghost"
                            className="justify-start"
                            onClick={() => {
                              setModelMenu(false)
                              state.openService(selection.providerIndex)
                            }}
                          >
                            {t('serviceConnection')}
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          className="justify-start text-destructive hover:text-destructive"
                          onClick={() => {
                            setModelMenu(false)
                            void removeModel()
                          }}
                        >
                          <Trash2Icon />
                          {t(accountActive ? 'accountRemove' : 'modelDelete')}
                        </Button>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                {accountModels.map((ref) => {
                  const key = accountKey(ref)
                  if (!nextVisitedAccountKeys.has(key)) return null
                  const account = accounts.find((account) => account.provider === ref.provider)
                  return (
                    <div
                      key={`${key}:${resetVersion}`}
                      hidden={!accountActive || selectedAccountRef !== ref}
                    >
                      <L2AccountModelDetails
                        account={account}
                        model={account?.models.find((model) => model.modelId === ref.modelId)}
                        overrides={ref.overrides}
                        onChange={(overrides) =>
                          onAccountModelsChange(
                            accountModels.map((current) =>
                              current === ref ? { ...ref, overrides } : current
                            )
                          )
                        }
                        onInputState={(inputState) => state.updateInputState(key, inputState)}
                      />
                    </div>
                  )
                })}
                {providers.flatMap((provider, providerIndex) =>
                  provider.models.map((model, modelIndex) => {
                    const selected =
                      !accountActive &&
                      selection?.providerIndex === providerIndex &&
                      selection.modelIndex === modelIndex
                    const key = modelKeys[providerIndex]?.[modelIndex]
                    if (!nextVisitedModelKeys.has(key)) return null
                    return (
                      <div key={`${key}:${resetVersion}`} hidden={!selected}>
                        <L2ModelEditor
                          biz={biz}
                          provider={provider}
                          model={model}
                          existingIds={existingIds(provider.provider, modelIndex)}
                          onChange={(next) => state.updateModel(providerIndex, modelIndex, next)}
                          onInputState={(inputState) => state.updateInputState(key, inputState)}
                        />
                      </div>
                    )
                  })
                )}
              </div>
            </>
          )}
        </section>
      </div>
      {catalog ? (
        <L2ModelCatalogDialog
          biz={biz}
          targets={providers.map(({ provider }) => ({
            provider,
            existingIds: existingIds(provider)
          }))}
          initialProvider={catalog.provider}
          initialQuery={catalog.query}
          onClose={() => setCatalog(null)}
          onApply={(provider, model) => {
            setCatalog(null)
            setAccountSelection(null)
            state.addModel(
              providers.findIndex((item) => item.provider === provider),
              model
            )
          }}
        />
      ) : null}
      <L2ModelAuthDialog
        open={auth.open}
        connected={connectionReady}
        providers={auth.providers}
        state={auth.state}
        loading={auth.loading}
        submitting={auth.submitting}
        error={auth.error}
        onClose={auth.close}
        onStart={auth.start}
        onRespond={auth.respond}
        onCopy={auth.copy}
        onOpenUrl={auth.openUrl}
        onRetry={() => (auth.state?.status === 'completed' ? void auth.finish() : auth.show())}
      />
      {pickerAccount ? (
        <L2AccountModelPicker
          key={pickerAccount.provider}
          account={pickerAccount}
          initialQuery={accountQuery}
          existingIds={existingIds(pickerAccount.provider)}
          onAdd={addAccountModels}
          onClose={() => setPickerProvider(null)}
        />
      ) : null}
      {newService || serviceIndex !== null ? (
        <L2ModelServiceDialog
          provider={newService ? emptyL2ModelProvider() : providers[serviceIndex!]}
          existingIds={providers
            .filter((_, index) => newService || index !== serviceIndex)
            .map((provider) => provider.provider)}
          isNew={newService}
          onApply={state.applyService}
          onDelete={state.deleteService}
          onClose={state.closeService}
          onDirtyChange={onServiceDirtyChange}
        />
      ) : null}
      {presetOpen && availableModel ? (
        <ModelPresetDialog
          models={[availableModel]}
          fixed
          presets={presets}
          onClose={() => setPresetOpen(false)}
          onAdd={(preset) => {
            onPresetsChange([...presets, preset])
            setPresetOpen(false)
          }}
        />
      ) : null}
      {dialog}
    </section>
  )
}
