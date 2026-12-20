'use client'

import {
  CircleHelpIcon,
  DicesIcon,
  EllipsisIcon,
  InfoIcon,
  LogOutIcon,
  ShieldCheckIcon,
  ShieldOffIcon
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import {
  L4AppDialogBody,
  L4AppDialogClose,
  L4AppDialogContent,
  L4AppDialogFooter,
  L4AppDialogHeader,
  L4AppDialogRoot,
  L4AppDialogTitle
} from '@client/l4_foundation/ui/l4-app-dialog'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { L4PasswordInput } from '@client/l4_foundation/ui/l4-password-input'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { L2LoginActivity } from './views/l2-login-activity'
import { useL2AuthSettings } from './hooks/l2-use-auth-settings'

export function L2AuthSettings(): React.JSX.Element {
  const { t } = useTranslation('auth')
  const state = useL2AuthSettings()
  const [panel, setPanel] = useState<'more' | 'password' | 'recovery' | null>(null)
  const enabled = state.settings?.enabled ?? false
  const busy = state.saving || state.signingOut || state.loading
  const StatusIcon = enabled ? ShieldCheckIcon : ShieldOffIcon
  const passwordAction = t(enabled ? 'changePassword' : 'setPassword')

  return (
    <section
      aria-labelledby="auth-settings-title"
      aria-busy={!state.settings && state.loading}
      className="peer/access @container min-w-0 space-y-2 text-sm"
    >
      <header className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h3
          id="auth-settings-title"
          tabIndex={-1}
          className="rounded-sm font-semibold focus-visible:outline-ring"
        >
          {t('settings:accessProtection')}
        </h3>
        {enabled && (
          <Button
            variant="ghost"
            className="-mr-2 gap-1.5 text-muted-foreground"
            disabled={busy}
            aria-busy={state.signingOut}
            onClick={() => void state.logout()}
          >
            {state.signingOut ? <L4LoadingSpinner aria-hidden="true" /> : <LogOutIcon />}
            {t(state.signingOut ? 'signingOut' : 'logout')}
          </Button>
        )}
      </header>
      {state.settings ? (
        <>
          <div className="divide-y rounded-xl border bg-card px-4 @min-[38rem]:px-5">
            <div className="flex min-h-15 flex-wrap items-center gap-2 py-3.5 @min-[32rem]:min-h-18 @min-[32rem]:gap-3">
              <StatusIcon className="size-4.5 shrink-0 text-foreground/80" aria-hidden="true" />
              <span className="font-medium">{t('protection')}</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
                  enabled
                    ? 'bg-status-success/10 text-status-success'
                    : 'bg-accent text-muted-foreground'
                )}
              >
                <span className="size-1.5 rounded-full bg-current" />
                {t(enabled ? 'enabled' : 'disabled')}
              </span>
              <div className="-mr-2 ml-auto flex items-center gap-1 @max-[20rem]:ml-6.5 @max-[20rem]:flex-1 @max-[20rem]:basis-full @max-[20rem]:justify-between">
                <Button
                  variant="secondary"
                  disabled={busy}
                  className="bg-accent @min-[32rem]:px-3"
                  onClick={() => {
                    state.resetPassword()
                    setPanel('password')
                  }}
                >
                  {passwordAction}
                </Button>
                {enabled && (
                  <Popover
                    open={panel === 'more'}
                    onOpenChange={(open) => setPanel(open ? 'more' : null)}
                  >
                    <PopoverTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          className="text-muted-foreground"
                          aria-label={t('moreOptions')}
                          title={t('moreOptions')}
                        />
                      }
                    >
                      <EllipsisIcon />
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      positionerClassName="z-[120]"
                      className="w-max min-w-36 gap-0 p-1"
                      finalFocus
                    >
                      <Button
                        variant="ghost"
                        className="justify-start"
                        onClick={() => setPanel('recovery')}
                      >
                        <CircleHelpIcon />
                        {t('recovery')}
                      </Button>
                      <Button
                        variant="ghost"
                        className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => {
                          setPanel(null)
                          void state.disable()
                        }}
                      >
                        <ShieldOffIcon />
                        {t('disable')}
                      </Button>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
            {enabled && state.settings.activity ? (
              <L2LoginActivity
                activity={state.settings.activity}
                disabled={busy}
                error={state.error}
                onSave={state.saveSource}
                onRefresh={state.retry}
              />
            ) : null}
          </div>
          {!enabled && <p className="text-muted-foreground">{t('publicAccess')}</p>}
          {state.error && panel !== 'password' && (
            <p className="text-destructive" role="alert">
              {state.error}
            </p>
          )}
          {(panel === 'password' || panel === 'recovery') && (
            <L4AppDialogRoot
              open
              onOpenChange={(open) => {
                if (open || state.saving) return
                if (panel === 'password') state.resetPassword()
                setPanel(null)
              }}
            >
              <L4AppDialogContent
                className="z-[120] max-w-[28.5rem]"
                backdropClassName="z-[115]"
                finalFocus
                showCloseButton={!state.saving}
              >
                <L4AppDialogHeader className="px-5 pt-5 pr-12">
                  <L4AppDialogTitle>
                    {panel === 'password' ? passwordAction : t('recovery')}
                  </L4AppDialogTitle>
                </L4AppDialogHeader>
                {panel === 'recovery' ? (
                  <L4AppDialogBody>
                    <div className="space-y-3 p-5">
                      <p className="text-muted-foreground">{t('recoveryDescription')}</p>
                      <code className="block rounded-lg bg-muted p-3 break-all">
                        {state.settings.configPath}
                      </code>
                    </div>
                  </L4AppDialogBody>
                ) : (
                  <>
                    <L4AppDialogBody>
                      <form
                        id="auth-password-form"
                        className="space-y-4 p-5"
                        aria-busy={busy}
                        onSubmit={(event) => {
                          event.preventDefault()
                          void state.save()
                        }}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="font-medium" htmlFor="auth-password">
                              {t(enabled ? 'newPassword' : 'password')}
                            </label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              title={t('generatePasswordHint')}
                              onClick={state.generatePassword}
                            >
                              <DicesIcon />
                              {t('generatePassword')}
                            </Button>
                          </div>
                          <L4PasswordInput
                            id="auth-password"
                            name="password"
                            className="[&::-ms-reveal]:hidden"
                            autoComplete="new-password"
                            minLength={12}
                            maxLength={64}
                            required
                            disabled={busy}
                            value={state.password}
                            aria-describedby={`auth-password-hint${state.error ? ' auth-settings-error' : ''}`}
                            onChange={(event) => state.setPassword(event.target.value)}
                          />
                        </div>
                        <p id="auth-password-hint" className="text-muted-foreground">
                          {t('passwordHint')}
                        </p>
                        {state.error && (
                          <p id="auth-settings-error" role="alert" className="text-destructive">
                            {state.error}
                          </p>
                        )}
                        <p className="flex items-start gap-2 text-muted-foreground">
                          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                          {t('saveEffect')}
                        </p>
                      </form>
                    </L4AppDialogBody>
                    <L4AppDialogFooter>
                      <L4AppDialogClose render={<Button variant="ghost" disabled={busy} />}>
                        {t('common:cancel')}
                      </L4AppDialogClose>
                      <Button
                        type="submit"
                        form="auth-password-form"
                        disabled={busy || !state.password}
                      >
                        {state.saving && <L4LoadingSpinner aria-hidden="true" />}
                        {t(state.saving ? 'saving' : enabled ? 'saveAndSignIn' : 'enable')}
                      </Button>
                    </L4AppDialogFooter>
                  </>
                )}
              </L4AppDialogContent>
            </L4AppDialogRoot>
          )}
        </>
      ) : state.loading ? (
        <div className="rounded-xl border bg-card px-4 @min-[38rem]:px-5" aria-busy="true">
          <div className="flex min-h-15 items-center gap-2 py-3.5 @min-[32rem]:min-h-18 @min-[32rem]:gap-3">
            <span className="size-4.5 rounded bg-muted" />
            <span className="font-medium">{t('protection')}</span>
            <span className="text-muted-foreground">—</span>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-destructive" role="alert">
            {state.error}
          </p>
          <Button variant="outline" onClick={state.retry}>
            {t('common:retry')}
          </Button>
        </div>
      )}
      {state.dialog}
    </section>
  )
}
