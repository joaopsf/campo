import { acoes, useEstado } from '../estado/loja'
import css from './BarraRede.module.css'

const TEXTO = { offline: 'Sem internet', instavel: 'Rede instável', online: 'Online' }

/** Mostra a conexão e deixa simular queda e rede ruim, pra ver a fila trabalhando. */
export function BarraRede() {
  const rede = useEstado((e) => e.rede)
  const fila = useEstado((e) => e.fila)
  const estado = rede.semInternet || rede.navegadorOffline ? 'offline' : rede.instavel ? 'instavel' : 'online'
  const pendentes = fila.filter((o) => !o.recusada).length

  return (
    <div className={css.barra}>
      <output className={`${css.selo} ${css[estado]}`}>
        <span className={css.ponto} aria-hidden="true" />
        {TEXTO[estado]}
        {pendentes > 0 && <span className={css.contagem}> · {pendentes} na fila</span>}
      </output>
      <fieldset className={css.simular}>
        <legend className={css.rotulo}>Simular</legend>
        <label className={css.chave}>
          <input type="checkbox" checked={rede.semInternet} onChange={(e) => acoes.definirRede({ semInternet: e.target.checked })} />
          <span>sem internet</span>
        </label>
        <label className={css.chave}>
          <input type="checkbox" checked={rede.instavel} onChange={(e) => acoes.definirRede({ instavel: e.target.checked })} />
          <span>rede instável</span>
        </label>
      </fieldset>
    </div>
  )
}
