'use client'

import { useTranslation } from 'react-i18next'
import { ChevronDownIcon, PackageIcon } from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@client/l4_foundation/ui/shadcn/collapsible'
import type {
  L2PluginCatalogDetail,
  L2PluginDownloadSource
} from '@common/l2_biz/plugin/l2-plugin-catalog-contract'
import {
  L4AppDialogBody,
  L4AppDialogContent,
  L4AppDialogFooter,
  L4AppDialogHeader,
  L4AppDialogRoot,
  L4AppDialogTitle
} from '@client/l4_foundation/ui/l4-app-dialog'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Textarea } from '@client/l4_foundation/ui/shadcn/textarea'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { L4LoadingState } from '@client/l4_foundation/ui/loading/l4-loading-state'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@client/l4_foundation/ui/shadcn/select'
import type { L2PluginDevAvailability } from '../hooks/l2-use-plugin-dev-availability'
import { L2PluginManagementChannel } from './l2-plugin-management-channel'
import { L2PluginDownloadSourceSelector } from './l2-plugin-download-source'

interface DirectInstallProps {
  children: React.ReactNode
  open: boolean
  dev: L2PluginDevAvailability
  source: string
  isNpm: boolean
  multiple: boolean
  tag: string
  selectedVersion: string
  onTag: (tag: string) => void
  detail: L2PluginCatalogDetail | null
  loading: boolean
  pending: boolean
  disabled: boolean
  error: string | null
  operationMessage?: string | null
  override: L2PluginDownloadSource['mode'] | 'default'
  registry: string
  onSource: (source: string) => void
  onMode: (mode: DirectInstallProps['override']) => void
  onRegistry: (registry: string) => void
  onRead: () => void
  onVersion: (version: string) => void
  onInstall: () => void
  onClose: () => void
}

export function L2PluginDirectInstall(props: DirectInstallProps): React.JSX.Element {
  const { t } = useTranslation('pluginManagement')
  return (
    <L4AppDialogRoot
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <L4AppDialogContent finalFocus className="z-[130] max-w-lg" backdropClassName="z-[120]">
        <L4AppDialogHeader className="p-5 pr-12 pb-3">
          <L4AppDialogTitle>{t('directInstall')}</L4AppDialogTitle>
        </L4AppDialogHeader>
        <L4AppDialogBody>
          <div className="min-w-0 space-y-3 px-5 pb-5">
            <label htmlFor="plugin-direct-source" className="block text-sm font-medium">
              {t('source')}
            </label>
            <Textarea
              id="plugin-direct-source"
              value={props.source}
              placeholder={t('batchSourcePlaceholder')}
              rows={2}
              disabled={props.pending}
              onChange={(event) => props.onSource(event.target.value)}
            />
            {props.isNpm || props.multiple ? (
              <Collapsible>
                <CollapsibleTrigger className="group flex min-h-8 items-center gap-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {t('advancedOptions')}
                  <ChevronDownIcon className="size-4 transition-transform group-aria-expanded:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent keepMounted className="hidden data-open:block">
                  <div className="space-y-3 pt-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span>{t('installChannel')}</span>
                      <L2PluginManagementChannel
                        value={props.tag}
                        dev={props.dev}
                        label={t('installChannel')}
                        placeholder={t('defaultChannel')}
                        disabled={props.pending}
                        onChange={props.onTag}
                      />
                    </div>
                    {props.isNpm ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={props.loading}
                        aria-busy={props.loading}
                        onClick={props.onRead}
                      >
                        {props.loading ? (
                          <L4LoadingSpinner aria-hidden="true" />
                        ) : (
                          <PackageIcon aria-hidden="true" />
                        )}
                        {t('readPackage')}
                      </Button>
                    ) : null}
                    {props.detail ? (
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                          {props.detail.name}
                        </span>
                        <Select
                          value={props.selectedVersion}
                          onOpenChange={(open, details) => {
                            if (open && (props.loading || props.pending)) details.cancel()
                          }}
                          items={[
                            { value: '', label: t('automaticVersion') },
                            ...[...new Set([props.detail.version, ...props.detail.versions])].map(
                              (version) => ({ value: version, label: version })
                            )
                          ]}
                          onValueChange={(version) => {
                            if (version !== null && !props.loading && !props.pending)
                              props.onVersion(version)
                          }}
                        >
                          <SelectTrigger
                            aria-label={t('version')}
                            aria-disabled={props.loading || props.pending}
                            className="max-w-full"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent positionerClassName="z-[160]">
                            <SelectItem value="" disabled={props.loading || props.pending}>
                              {t('automaticVersion')}
                            </SelectItem>
                            {[...new Set([props.detail.version, ...props.detail.versions])].map(
                              (version) => (
                                <SelectItem
                                  key={version}
                                  value={version}
                                  disabled={props.loading || props.pending}
                                >
                                  {version}
                                </SelectItem>
                              )
                            )}
                          </SelectContent>
                        </Select>
                        <span className="text-xs text-muted-foreground">
                          {t('targetVersion', { version: props.detail.version })}
                        </span>
                      </div>
                    ) : null}
                    <L2PluginDownloadSourceSelector
                      id="plugin-direct-download"
                      mode={props.override}
                      registry={props.registry}
                      override
                      saving={props.pending}
                      onMode={props.onMode}
                      onRegistry={props.onRegistry}
                    />
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ) : null}
            {props.error ? (
              <p
                role="alert"
                className="text-sm whitespace-pre-wrap text-destructive [overflow-wrap:anywhere]"
              >
                {props.error}
              </p>
            ) : null}
            {props.operationMessage ? (
              <L4LoadingState compact className="justify-start [overflow-wrap:anywhere]">
                {props.operationMessage}
              </L4LoadingState>
            ) : null}
          </div>
        </L4AppDialogBody>
        <L4AppDialogFooter>
          <Button variant="outline" onClick={props.onClose}>
            {t('close')}
          </Button>
          <Button
            disabled={
              props.disabled ||
              props.loading ||
              props.pending ||
              !props.source.trim() ||
              (props.tag === 'dev' && !props.dev.version)
            }
            onClick={props.onInstall}
          >
            {props.pending ? <L4LoadingSpinner aria-hidden="true" /> : null}
            {t(props.pending ? 'installing' : props.multiple ? 'batchInstall' : 'install')}
          </Button>
        </L4AppDialogFooter>
      </L4AppDialogContent>
      {props.children}
    </L4AppDialogRoot>
  )
}
