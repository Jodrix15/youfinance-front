import { useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '@/components/ui/Modal'
import type { AvisosTrofeos, TrofeosResponse } from '@/types/api'
import { buscar, nombreRango, useTextos, type ConPista } from './comun'
import Medalla from './Medalla'
import s from './Trofeos.module.css'

const COLORES = ['#f6d568', '#2f81f7', '#1d9e75', '#e0a06c', '#b5ecf7', '#d4537e']

function Confeti() {
  return (
    <div className={s.confeti} aria-hidden="true">
      {Array.from({ length: 34 }, (_, i) => {
        const a = (i / 34) * 2 * Math.PI
        const lejos = 130 + ((i * 47) % 90)
        const estilo = {
          '--x': `${Math.round(Math.cos(a) * lejos)}px`,
          '--y': `${Math.round(Math.sin(a) * lejos * 0.8 - 30)}px`,
          '--r': `${(i * 67) % 360}deg`,
          '--d': `${(i * 13) % 120}ms`,
          background: COLORES[i % COLORES.length],
        } as CSSProperties
        return <i key={i} style={estilo} />
      })}
    </div>
  )
}

const Escudo = ({ nivel }: { nivel: number }) => (
  <div className={s.escudo}>
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 4l24 8v19c0 15-10 24-24 29C18 55 8 46 8 31V12z" fill="#1d6fe0" stroke="#8fbcff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M32 11l17 5.7V31c0 11-7 18-17 22z" fill="#fff" fillOpacity=".14" />
    </svg>
    <b>{nivel}</b>
  </div>
)

const Conseguida = ({ x }: { x: ConPista }) => (
  <Medalla pista={x.pista.codigo} metal={x.trofeo.metal} estado="CONSEGUIDO" />
)

/**
 * Ventana del centro al conseguir algo. Un trofeo o un rango salen con su nombre; si hay más,
 * una sola para todos, con el resumen a un clic.
 */
export default function AvisoTrofeos({ aviso, datos, onClose }: {
  aviso: AvisosTrofeos
  datos: TrofeosResponse
  onClose: () => void
}) {
  const navigate = useNavigate()
  const { t, num, nombre, pista } = useTextos()
  const [resumen, setResumen] = useState(false)
  const lista = buscar(datos.pistas, aviso.trofeos)
  const sube = aviso.nivelAhora - aviso.nivelAntes
  const antes = nombreRango(datos, aviso.nivelAntes)
  const ahora = nombreRango(datos, aviso.nivelAhora)
  const metalYXp = (x: ConPista) => `${t(`trofeos.metales.${x.trofeo.metal}`)}, +${num(x.trofeo.xp)} XP`

  function irA(ruta: string) {
    onClose()
    navigate(ruta)
  }

  let titulo: string
  let sobre: string
  let escena: ReactNode
  let cuerpo: ReactNode
  let boton: [string, () => void]

  if (sube <= 0 && lista.length === 1) {
    const x = lista[0]
    titulo = nombre(x)
    sobre = t('trofeos.aviso.trofeo')
    escena = <div className={s.escena}><Confeti /><i className={s.luz} /><Conseguida x={x} /></div>
    cuerpo = <p>{metalYXp(x)}</p>
    boton = [t('trofeos.aviso.verTrofeo'), () => irA(`/trofeos?trofeo=${x.trofeo.codigo}`)]
  } else if (sube === 1 && lista.length <= 1) {
    const siguiente = nombreRango(datos, aviso.nivelAhora + 1)
    titulo = t('trofeos.aviso.yaEres', { rango: ahora })
    sobre = t('trofeos.aviso.rango')
    escena = <div className={s.escena}><Confeti /><i className={`${s.luz} ${s.azul}`} /><Escudo nivel={aviso.nivelAhora} /></div>
    cuerpo = (
      <>
        <p>
          {siguiente
            ? t('trofeos.aviso.antesYSiguiente', { antes, siguiente })
            : t('trofeos.aviso.antesYMaximo', { antes })}
        </p>
        {lista.map((x) => (
          <div key={x.trofeo.codigo} className={s.conTrofeo}>
            <Conseguida x={x} />
            <div><b>{nombre(x)}</b><span>{metalYXp(x)}</span></div>
          </div>
        ))}
      </>
    )
    boton = [t('trofeos.aviso.verRangos'), () => irA('/trofeos?rangos=1')]
  } else {
    const mejores = [...lista].sort((a, b) => b.trofeo.xp - a.trofeo.xp).slice(0, 3)
    // La mejor, en el centro y más grande.
    const podio = mejores.length === 3 ? [mejores[1], mejores[0], mejores[2]] : mejores
    const partes = [
      lista.length > 0 && t('trofeos.aviso.nTrofeos', { count: lista.length }),
      sube > 0 && t('trofeos.aviso.nRangos', { count: sube }),
    ].filter(Boolean)
    titulo = partes.length === 2 ? t('trofeos.aviso.y', { a: partes[0], b: partes[1] }) : String(partes[0])
    sobre = t(aviso.primeraVez ? 'trofeos.aviso.historial' : 'trofeos.aviso.desdeLaUltima')
    escena = resumen ? null : (
      <div className={`${s.escena} ${podio.length === 3 ? s.podio : ''}`}>
        <Confeti />
        <i className={`${s.luz} ${podio.length ? '' : s.azul}`} />
        {podio.length ? podio.map((x) => <Conseguida key={x.trofeo.codigo} x={x} />) : <Escudo nivel={aviso.nivelAhora} />}
      </div>
    )
    cuerpo = (
      <>
        {sube > 0 && <p>{t('trofeos.aviso.deA', { antes, ahora })}</p>}
        {resumen && (
          <ul className={s.resumen}>
            {lista.map((x) => (
              <li key={x.trofeo.codigo}>
                <Conseguida x={x} />
                <div><b>{nombre(x)}</b><span>{pista(x.pista)}</span></div>
                <span>+{num(x.trofeo.xp)} XP</span>
              </li>
            ))}
          </ul>
        )}
      </>
    )
    boton = !lista.length
      ? [t('trofeos.aviso.verRangos'), () => irA('/trofeos?rangos=1')]
      : !resumen
        ? [t('trofeos.aviso.verResumen'), () => setResumen(true)]
        : aviso.primeraVez
          ? [t('trofeos.aviso.verPorFecha'), () => irA('/trofeos?vista=fecha')]
          : [t('trofeos.aviso.ocultarResumen'), () => setResumen(false)]
  }

  return (
    <Modal open onClose={onClose} maxWidth={400} ariaLabel={`${sobre}: ${titulo}`} className={s.ventana}>
      <div className={s.celebra}>
        {escena}
        <p className={s.sobre}>{sobre}</p>
        <h3>{titulo}</h3>
        {cuerpo}
      </div>
      <div className={s.pie}>
        <button type="button" className={s.suave} onClick={boton[1]}>{boton[0]}</button>
        <button type="button" className={s.boton} data-autofocus onClick={onClose}>{t('trofeos.aviso.seguir')}</button>
      </div>
    </Modal>
  )
}
