'use client'

import { useActionState, useState } from 'react'
import { Icon } from '@/components/icons'
import { useI18n } from '@/lib/i18n/provider'
import { enterDemoAction, loginAction, type LoginState } from './actions'

type LoginFormProps = {
  configured: boolean
  next: string
}

export function LoginForm({ configured, next }: LoginFormProps) {
  const { t } = useI18n()
  const a = t.auth
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, undefined)
  const [quickState, quickAction, quickPending] = useActionState<LoginState, FormData>(
    loginAction,
    undefined,
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  return (
    <>
      <form className="auth-form" action={formAction} noValidate={false}>
        <input type="hidden" name="next" value={next} />

        {!configured ? (
          <div className="form-note" role="status">
            <Icon name="warning" size={16} />
            <span>
              <strong>{a.noConfigTitle}</strong> {a.noConfigBeforeUrl}{' '}
              <span className="mono">DATABASE_URL</span> {a.noConfigAfter}
            </span>
          </div>
        ) : null}

        {state?.error ? (
          <div className="form-error" role="alert">
            <Icon name="alertCircle" size={16} />
            <span>{state.error}</span>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="email">{a.emailLabel}</label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            placeholder={a.emailPlaceholder}
            autoComplete="email"
            inputMode="email"
            required
            disabled={!configured || pending}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="password">{a.passwordLabel}</label>
          </div>
          <div className="input-wrap">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="input input-icon"
              placeholder={a.passwordPlaceholder}
              autoComplete="current-password"
              required
              minLength={6}
              disabled={!configured || pending}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              className="input-toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? a.hidePassword : a.showPassword}
              aria-pressed={showPassword}
              tabIndex={-1}
            >
              <Icon name={showPassword ? 'eyeOff' : 'eye'} size={17} />
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!configured || pending}>
          {pending ? a.submitting : a.submit}
          {!pending ? <Icon name="arrowRight" size={17} /> : null}
        </button>
      </form>

      {configured ? (
        <div className="auth-accounts">
          <p className="auth-accounts-title">
            <Icon name="user" size={15} />
            {a.accountsTitle}
          </p>
          <p className="auth-accounts-text">{a.accountsText}</p>
          {quickState?.error ? (
            <div className="form-error" role="alert">
              <Icon name="alertCircle" size={16} />
              <span>{quickState.error}</span>
            </div>
          ) : null}
          <ul className="auth-account-list">
            {a.accounts.map((account) => (
              <li key={account.email} className="auth-account">
                <div className="auth-account-info">
                  <strong>{account.name}</strong>
                  <span>
                    {account.role} · {account.access}
                  </span>
                  <code>{account.email}</code>
                  <code>{account.password}</code>
                </div>
                <form action={quickAction}>
                  <input type="hidden" name="email" value={account.email} />
                  <input type="hidden" name="password" value={account.password} />
                  <input type="hidden" name="next" value={next} />
                  <button type="submit" className="btn btn-outline btn-sm" disabled={quickPending}>
                    <Icon name="arrowRight" size={14} />
                    {quickPending ? a.submitting : a.accountsQuick}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="divider">{a.divider}</div>

      <div className="demo-box">
        <p>{a.demoText}</p>
        <form action={enterDemoAction}>
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="btn btn-lime btn-block">
            <Icon name="sparkles" size={16} />
            {a.demoButton}
          </button>
        </form>
      </div>

      <p className="auth-footnote">
        <Icon name="shield" size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
        {a.footnoteBefore} <span className="mono">NEXT_PUBLIC_*</span> {a.footnoteMid}{' '}
        <span className="mono">DATABASE_URL</span>
        {a.footnoteEnd}
      </p>
    </>
  )
}
