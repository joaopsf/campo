import { useState } from 'react'
import { MODELOS, progresso, type Modelo } from '../dominio/vistoria'
import { acoes, useEstado } from '../estado/loja'
import { irPara } from '../lib/ganchos'
import css from './Lista.module.css'
import { Icone } from './Icone'
import { PainelFila } from './PainelFila'
import { SeloEnvio } from './SeloEnvio'

const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })

async function criar(modelo: Modelo) {
  irPara(`#/vistoria/${await acoes.criar(modelo)}`)
}

export function Lista() {
  const vistorias = useEstado((e) => e.vistorias)
  const carregado = useEstado((e) => e.carregado)
  const [escolhendo, setEscolhendo] = useState(false)

  return (
    <div className={css.tela}>
      <section>
        <div className={css.cabeca}>
          <h1>Vistorias</h1>
          <button className="botao primario" onClick={() => setEscolhendo((x) => !x)} aria-expanded={escolhendo}>
            <Icone nome="mais" />
            Nova vistoria
          </button>
        </div>

        {escolhendo && (
          <div className={css.modelos}>
            {MODELOS.map((m) => (
              <button key={m.id} className={`placa ${css.modelo}`} onClick={() => void criar(m)}>
                <strong>{m.nome}</strong>
                <span>{m.itens.length} itens</span>
              </button>
            ))}
          </div>
        )}

        {carregado && !vistorias.length && !escolhendo && (
          <div className={`placa ${css.vazio}`}>
            <p>
              <strong>Nenhuma vistoria ainda.</strong>
            </p>
            <p>
              Crie uma, marque “sem internet” lá em cima e continue preenchendo. Tudo fica salvo no aparelho e sobe sozinho quando a conexão
              voltar.
            </p>
          </div>
        )}

        <ul className={css.lista}>
          {vistorias.map((v) => {
            const p = progresso(v)
            return (
              <li key={v.id}>
                <a href={`#/vistoria/${v.id}`} className={`placa ${css.cartao}`}>
                  <div className={css.topo}>
                    <strong className={css.titulo}>{v.titulo}</strong>
                    <SeloEnvio vistoria={v} />
                  </div>
                  <span className={css.local}>{v.local || 'Local não informado'}</span>
                  <div className={css.barra} aria-hidden="true">
                    <span style={{ width: `${p.fracao * 100}%` }} />
                  </div>
                  <div className={css.rodape}>
                    <span>
                      {v.situacao === 'concluida' ? '✓ Concluída' : `${p.respondidos} de ${p.total} itens`}
                      {p.problemas > 0 && <b className={css.problemas}> · {p.problemas} com problema</b>}
                    </span>
                    <span>{data.format(v.atualizadaEm)}</span>
                  </div>
                </a>
              </li>
            )
          })}
        </ul>
      </section>

      <PainelFila />
    </div>
  )
}
