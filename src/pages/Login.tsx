import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/AuthContext'
import { apiErrorMessage } from '@/lib/api'
import { MIN_CONTRASENA } from '@/lib/contrasena'
import { LogoIcon } from '@/components/ui/LogoIcon'
import s from './Login.module.css'

type Tab = 'signin' | 'signup'

// Acceso rápido con la cuenta de demostración. Solo aparece si se definen las dos
// variables: en local van en .env.local, que git ignora. Todo lo que empieza por
// VITE_ acaba en el JavaScript público, así que en producción no se definen.
const DEMO_USER = import.meta.env.VITE_DEMO_USER ?? ''
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? ''

export default function Login() {
  const { login, register } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  // «Tengo un código», en la portada, enlaza a /login?registro.
  const [params] = useSearchParams()
  const [tab, setTab] = useState<Tab>(params.has('registro') ? 'signup' : 'signin')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [invitationCode, setInvitationCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (tab === 'signin') {
        await login({ username, password })
      } else {
        await register({ username, password, invitationCode })
      }
      navigate('/', { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  async function demo() {
    setError(null)
    setLoading(true)
    try {
      await login({ username: DEMO_USER, password: DEMO_PASSWORD })
      navigate('/', { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={s.screen}>
      <div className={s.card}>
        <Link className={s.logo} to="/" aria-label="YouFinance: volver a la portada">
          <div className={s.logoIcon}>
            <LogoIcon />  
          </div>
          <div className={s.brand}>
            You<span>Finance</span>
          </div>
        </Link>

        <div className={s.title}>
          {tab === 'signin' ? t('login.welcome') : t('login.createAccount')}
        </div>
        <div className={s.sub}>
          {tab === 'signin' ? t('login.accessSub') : t('login.createSub')}
        </div>

        <div className={s.tabs}>
          <button
            type="button"
            className={`${s.tab} ${tab === 'signin' ? s.tabActive : ''}`}
            onClick={() => setTab('signin')}
          >
            {t('login.signin')}
          </button>
          <button
            type="button"
            className={`${s.tab} ${tab === 'signup' ? s.tabActive : ''}`}
            onClick={() => setTab('signup')}
          >
            {t('login.signup')}
          </button>
        </div>

        <form onSubmit={submit}>
          <div className={s.field}>
            <label>{t('login.user')}</label>
            <input
              type="text"
              autoComplete="username"
              placeholder={t('login.userPlaceholder')}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div className={s.field}>
            <label>{t('login.password')}</label>
            <input
              type="password"
              autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
              placeholder={tab === 'signup' ? `Mínimo ${MIN_CONTRASENA} caracteres` : '••••••••'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={tab === 'signup' ? MIN_CONTRASENA : undefined}
              required
            />
          </div>
          {tab === 'signup' && (
            <div className={s.field}>
              <label>{t('login.invitationCode')}</label>
              <input
                type="text"
                autoComplete="off"
                placeholder={t('login.invitationPlaceholder')}
                value={invitationCode}
                onChange={(e) => setInvitationCode(e.target.value)}
                required
              />
            </div>
          )}
          <button className={s.btn} type="submit" disabled={loading}>
            {loading ? t('common.loading') : tab === 'signin' ? t('login.enter') : t('login.createAccount')}
          </button>
        </form>

        {DEMO_USER && DEMO_PASSWORD && (
          <>
            <div className={s.divider}>o</div>
            <button type="button" className={s.demo} onClick={demo} disabled={loading}>
              {t('login.demo')}
            </button>
          </>
        )}

        {error && <div className={s.error}>{error}</div>}

        <div className={s.footer}>{t('login.footer')}</div>
      </div>
    </div>
  )
}
