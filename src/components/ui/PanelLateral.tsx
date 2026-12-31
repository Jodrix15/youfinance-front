import type { ReactNode } from 'react'
import s from './PanelLateral.module.css'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  /** Solo por tener las mismas props que Modal: aquí el ancho lo fija la página. */
  maxWidth?: number
  /** Con él sale una flecha para volver a lo que había antes en el panel. */
  onBack?: () => void
}

/**
 * Panel al lado del contenido, con las mismas props que Modal pero sin tapar ni
 * bloquear la página. Escape lo cierra si el foco está dentro. No toma el foco al
 * montarse: decide la página, que puede refrescarlo mientras se edita otra cosa.
 */
export default function PanelLateral({ open, onClose, title, children, footer, onBack }: Props) {
  if (!open) return null
  return (
    <aside
      className={s.panel}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) onClose()
      }}
    >
      <div className={s.head}>
        {onBack && (
          <button type="button" className={`icon-btn ${s.volver}`} aria-label="Volver" title="Volver" onClick={onBack}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0" />
            </svg>
          </button>
        )}
        <span className={s.title}>{title}</span>
        <button type="button" className="icon-btn" aria-label="Cerrar el panel" title="Cerrar" onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708" />
          </svg>
        </button>
      </div>
      <div className={s.body}>{children}</div>
      {footer && <div className={s.footer}>{footer}</div>}
    </aside>
  )
}
