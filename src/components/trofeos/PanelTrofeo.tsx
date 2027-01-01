import { useNavigate } from 'react-router-dom'
import PanelLateral from '@/components/ui/PanelLateral'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { TrofeosResponse } from '@/types/api'
import { actual, avance, DESTINO, DESTINO_PASO, useTextos, type ConPista } from './comun'
import Medalla from './Medalla'
import s from './Trofeos.module.css'

/** Detalle de un trofeo: por dónde va, qué cuenta y cómo se mantiene. */
export function PanelTrofeo({ x, cierre, onClose }: { x: ConPista; cierre: string; onClose: () => void }) {
  const navigate = useNavigate()
  const { t, num, mes, soloMes, pista, nombre, cantidad, deTanto, faltan } = useTextos()
  const { pista: p, trofeo } = x
  const a = avance(p, trofeo)
  const conseguido = trofeo.estado !== 'SIN_CONSEGUIR'
  const [ruta, sitio] = DESTINO_PASO[trofeo.codigo] ?? DESTINO[p.codigo]
  const proximo = new Date(`${cierre}-01T00:00`)
  proximo.setMonth(proximo.getMonth() + 1)
  const proximoMes = `${proximo.getFullYear()}-${String(proximo.getMonth() + 1).padStart(2, '0')}`

  return (
    <PanelLateral open onClose={onClose} title={pista(p)}>
      <div className={s.grande}>
        <Medalla pista={p.codigo} metal={trofeo.metal} estado={trofeo.estado} />
        <h3>{nombre(x)}</h3>
        <p>{trofeo.fecha ? t('trofeos.conseguidoEn', { mes: mes(trofeo.fecha, true) }) : t('trofeos.sinConseguir')}</p>
      </div>
      {trofeo.estado === 'EN_RIESGO' && (
        <div className={s.nota}>
          <b>{t('trofeos.enRiesgo')}</b>
          {p.codigo === 'DIVERSIFICACION'
            ? t('trofeos.riesgoCategorias')
            : t('trofeos.riesgoTexto', { mes: soloMes(cierre, true), siguiente: soloMes(proximoMes, true) })}
        </div>
      )}
      {trofeo.estado === 'EN_PAUSA' && (
        <div className={s.nota}>
          <b>{t('trofeos.enPausa')}</b>
          {t('trofeos.pausaTexto', { meta: cantidad(p, trofeo.objetivo ?? 0) })}
        </div>
      )}
      {a != null && (!conseguido || trofeo.vivo) && (
        <div className={s.avance}>
          <p>
            <b>
              {trofeo.estado === 'CONSEGUIDO'
                ? t('trofeos.ahora', { n: cantidad(p, actual(p) ?? 0) })
                : deTanto(p, trofeo)}
            </b>
            <span>{faltan(p, trofeo) ?? t('trofeos.loMantienes')}</span>
          </p>
          <ProgressBar value={a} className={s.fina} />
        </div>
      )}
      {a == null && trofeo.objetivo != null && !conseguido && (
        <div className={s.nota}>
          {p.mesesFaltan > 0 ? t('trofeos.faltanMeses', { count: p.mesesFaltan }) : t('trofeos.sinDatos')}
        </div>
      )}
      <div className={s.dato}><span>{t('trofeos.nivel')}</span><b>{t(`trofeos.metales.${trofeo.metal}`)}</b></div>
      <div className={s.dato}><span>{t('trofeos.experiencia')}</span><b>{num(trofeo.xp)} XP</b></div>
      <div className={s.dato}><span>{t('trofeos.duracion')}</span><b>{t(trofeo.vivo ? 'trofeos.mesAMes' : 'trofeos.paraSiempre')}</b></div>
      <p className={s.explica}>{t(`trofeos.pistas.${p.codigo}.explica`)}</p>
      {trofeo.vivo && <p className={s.explica}>{t('trofeos.comoSeMantiene')}</p>}
      <button type="button" className={`${s.suave} ${s.ancho}`} onClick={() => navigate(ruta)}>
        {t('trofeos.irA', { sitio: t(sitio) })}
      </button>
    </PanelLateral>
  )
}

/** Los diez rangos y cuánto falta para el siguiente. */
export function PanelRangos({ datos, onClose }: { datos: TrofeosResponse; onClose: () => void }) {
  const { t, num, mes } = useTextos()
  const { rango, mejor, rangos } = datos
  const faltan = rango.xpSiguiente == null ? 0 : rango.xpSiguiente - rango.experienciaTotal
  const siguiente = rangos.find((r) => r.nivel === rango.nivel + 1)
  return (
    <PanelLateral open onClose={onClose} title={t('trofeos.tuRango')}>
      <div className={s.avance}>
        <p><b>{rango.nombre}</b><span>{num(rango.experienciaTotal)} XP</span></p>
        <ProgressBar value={rango.progreso} className={`${s.fina} ${s.verde}`} />
        <p className={s.debajo}>
          <span>{siguiente ? t('trofeos.faltanXp', { xp: num(faltan), rango: siguiente.nombre }) : t('trofeos.rangoMaximo')}</span>
        </p>
        {mejor.nivel > rango.nivel && (
          <p className={s.debajo}><span>{t('trofeos.mejorRango', { rango: mejor.nombre, mes: mes(mejor.mes) })}</span></p>
        )}
      </div>
      <ol className={s.rangos}>
        {rangos.map((r) => (
          <li key={r.nivel} data-hecho={r.nivel <= rango.nivel || undefined} aria-current={r.nivel === rango.nivel || undefined}>
            <i>{r.nivel}</i><b>{r.nombre}</b><span>{num(r.xpMinimo)} XP</span>
          </li>
        ))}
      </ol>
      <p className={s.explica}>{t('trofeos.comoSuma')}</p>
      <p className={s.explica}>{t('trofeos.comoBaja')}</p>
    </PanelLateral>
  )
}
