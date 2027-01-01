import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Skeleton from '@/components/ui/Skeleton'
import s from './Widgets.module.css'

export function WidgetLoading() {
  return <Skeleton height="100%" radius="var(--r-md)" style={{ display: 'block', flex: 1, minHeight: 90 }} />
}

export function WidgetError({ message }: { message?: string }) {
  return <p className={s.nada} style={{ color: 'var(--down)' }}>{message ?? 'No se pudieron cargar los datos.'}</p>
}

export function WidgetEmpty({ message, enlace }: { message?: ReactNode; enlace?: { a: string; texto: string } }) {
  return (
    <p className={s.nada}>
      {message ?? 'Sin datos todavía.'}
      {enlace && <Link to={enlace.a}>{enlace.texto}</Link>}
    </p>
  )
}
