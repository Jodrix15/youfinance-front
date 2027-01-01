import { useTranslation } from 'react-i18next'
import PanelLateral from '@/components/ui/PanelLateral'
import Toggle from '@/components/ui/Toggle'
import { Encima } from './piezas'
import { WIDGETS } from './registry'
import s from './Personalizar.module.css'

/** Panel para elegir qué widgets se ven. */
export default function Personalizar({ visibles, onCambiar, onRecomendada, onClose }: {
  visibles: string[]
  onCambiar: (id: string, ver: boolean) => void
  onRecomendada: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  return (
    <Encima>
      <PanelLateral
        open
        onClose={onClose}
        title={t('dashboard.customizeTitle')}
        footer={<button type="button" className="btn-ghost" onClick={onRecomendada}>{t('dashboard.recommended')}</button>}
      >
        <ul className={s.lista}>
          {WIDGETS.map((w) => (
            <li key={w.id}>
              <div>
                <b>{t(`widgets.${w.id}`)}</b>
                {w.nuevo && <em>{t('dashboard.new')}</em>}
                <small>{t(`widgetsInfo.${w.id}`)}</small>
              </div>
              <Toggle
                checked={visibles.includes(w.id)}
                onChange={(ver) => onCambiar(w.id, ver)}
                ariaLabel={t(`widgets.${w.id}`)}
              />
            </li>
          ))}
        </ul>
      </PanelLateral>
    </Encima>
  )
}
