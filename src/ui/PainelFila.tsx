import type { Operacao } from '../sync/fila'
import { acoes, useEstado } from '../estado/loja'
import { useAgora } from '../lib/ganchos'
import css from './PainelFila.module.css'
import { Icone } from './Icone'

const hora = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'medium', timeZone: 'America/Sao_Paulo' })

function descrever(o: Operacao, agora: number) {
  if (o.recusada) return `Recusada: ${o.ultimoErro}`
  if (!o.tentativas) return 'Aguardando envio'
  const segundos = Math.max(0, Math.ceil((o.proximaEm - agora) / 1000))
  return `${o.tentativas}ª falha (${o.ultimoErro}) · de novo em ${segundos}s`
}

/** Bastidores: o que está esperando pra subir e o que a nuvem já recebeu. */
export function PainelFila() {
  const fila = useEstado((e) => e.fila)
  const nuvem = useEstado((e) => e.nuvem)
  const vistorias = useEstado((e) => e.vistorias)
  const agora = useAgora()
  const nome = (id: string) => vistorias.find((v) => v.id === id)?.titulo ?? 'Vistoria'

  return (
    <section className={css.painel} aria-labelledby="titulo-fila">
      <div className={css.cabeca}>
        <h2 id="titulo-fila">Fila de envio</h2>
        {fila.some((o) => !o.recusada) && (
          <button className="botao pequeno" onClick={() => void acoes.tentarAgora()}>
            <Icone nome="enviar" />
            Tentar agora
          </button>
        )}
      </div>

      {fila.length === 0 ? (
        <p className={css.vazio}>Nada esperando. Tudo que foi feito no aparelho já está na nuvem.</p>
      ) : (
        <ol className={css.lista}>
          {fila.map((o) => (
            <li key={o.id} className={o.recusada ? css.recusada : o.tentativas ? css.tentando : undefined}>
              <span className={css.tipo}>{o.tipo === 'foto' ? 'Foto' : 'Dados'}</span>
              <span className={css.nome}>{nome(o.vistoriaId)}</span>
              <span className={css.estado}>{descrever(o, agora)}</span>
            </li>
          ))}
        </ol>
      )}

      <h2 className={css.subtitulo}>Na nuvem</h2>
      {nuvem.length === 0 ? (
        <p className={css.vazio}>Nada recebido ainda.</p>
      ) : (
        <ul className={css.lista}>
          {nuvem.map((n) => (
            <li key={n.id}>
              <span className={css.tipo}>v{n.versao}</span>
              <span className={css.nome}>{n.titulo}</span>
              <span className={css.estado}>
                {n.itens} respondidos · {n.fotos} fotos · {n.situacao === 'concluida' ? 'concluída' : 'rascunho'} ·{' '}
                {hora.format(n.recebidaEm)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <button className={css.recomecar} onClick={() => void acoes.recomecar()}>
        <Icone nome="recomecar" />
        Apagar tudo e recomeçar a demonstração
      </button>
    </section>
  )
}
