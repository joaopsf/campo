import type { Vistoria } from '../dominio/vistoria'
import { useEstado } from '../estado/loja'
import { useAgora } from '../lib/ganchos'
import css from './SeloEnvio.module.css'
import { situacaoDoEnvio, textoDaSituacao } from './situacao'

export function SeloEnvio({ vistoria }: { vistoria: Vistoria }) {
  const fila = useEstado((e) => e.fila)
  const nuvem = useEstado((e) => e.nuvem)
  const agora = useAgora()
  const s = situacaoDoEnvio(vistoria, fila, nuvem, agora)
  return (
    <span className={`${css.selo} ${css[s.tipo]}`} title={s.tipo === 'tentando' || s.tipo === 'recusada' ? s.erro : undefined}>
      {textoDaSituacao(s)}
    </span>
  )
}
