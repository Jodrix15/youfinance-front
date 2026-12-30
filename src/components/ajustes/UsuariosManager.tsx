import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { adminApi, type Usuario } from '@/lib/adminApi'
import { apiErrorMessage } from '@/lib/api'
import Modal from '@/components/ui/Modal'
import Skeleton from '@/components/ui/Skeleton'
import s from '@/pages/Ajustes.module.css'
import u from './UsuariosManager.module.css'

/** El administrador da una contraseña temporal a quien ha olvidado la suya. */
export default function UsuariosManager() {
  const { user } = useAuth()
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'usuarios'],
    queryFn: adminApi.usuarios,
  })
  const [para, setPara] = useState<Usuario | null>(null)

  return (
    <section className={s.card}>
      <h2 className={s.cardTitle}>Usuarios</h2>
      <p className={u.texto}>
        Si alguien olvida su contraseña, genera aquí una temporal y pásasela.
      </p>
      {isLoading ? (
        <Skeleton width="100%" height={120} />
      ) : error ? (
        <div className={s.error}>{apiErrorMessage(error)}</div>
      ) : (
        data?.map((x) => (
          <div key={x.id} className={u.fila}>
            <span className={u.nombre}>
              {x.username}
              {x.role === 'ROLE_ADMIN' && <span className={s.badge}>admin</span>}
            </span>
            {x.username !== user?.username && (
              <button
                type="button"
                className={s.btnGhost}
                aria-label={`Contraseña temporal para ${x.username}`}
                onClick={() => setPara(x)}
              >
                Contraseña temporal
              </button>
            )}
          </div>
        ))
      )}
      {para && <TemporalModal usuario={para} onClose={() => setPara(null)} />}
    </section>
  )
}

function TemporalModal({ usuario, onClose }: { usuario: Usuario; onClose: () => void }) {
  const [propia, setPropia] = useState('')
  const [temporal, setTemporal] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function generar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      setTemporal(await adminApi.contrasenaTemporal(usuario.id, propia))
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Contraseña temporal para ${usuario.username}`}
      closeOnBackdrop={false}
    >
      {temporal ? (
        <>
          <div className={u.contrasena}>{temporal}</div>
          <p className={u.texto}>
            Cópiala ahora: no se vuelve a mostrar. Al entrar, que la cambie en Ajustes, Seguridad.
          </p>
          <div className={s.actions}>
            <button type="button" className={s.btn} onClick={onClose}>
              Hecho
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={generar}>
          <p className={u.texto}>
            Su contraseña actual dejará de valer y se cerrarán sus sesiones.
          </p>
          <div className={s.field}>
            <label htmlFor="contrasena-admin">Tu contraseña, para confirmar</label>
            <input
              id="contrasena-admin"
              type="password"
              autoComplete="current-password"
              value={propia}
              aria-invalid={!!error}
              onChange={(e) => setPropia(e.target.value)}
              required
            />
            {error && <div className={s.fieldError}>{error}</div>}
          </div>
          <div className={s.actions}>
            <button className={s.btn} type="submit" disabled={enviando}>
              {enviando ? 'Generando…' : 'Generar'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
