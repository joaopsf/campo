import { useState } from 'react'
import { pendencias, progresso } from '../dominio/vistoria'
import { acoes, useEstado } from '../estado/loja'
import css from './TelaVistoria.module.css'
import { Icone } from './Icone'
import { ItemChecklist } from './ItemChecklist'
import { SeloEnvio } from './SeloEnvio'

const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })

export function TelaVistoria({ id }: { id: string }) {
  const vistoria = useEstado((e) => e.vistorias.find((v) => v.id === id))
  const carregado = useEstado((e) => e.carregado)
  const [tentouConcluir, setTentouConcluir] = useState(false)

  if (!vistoria) {
    return carregado ? (
      <div className="placa" style={{ padding: '1.25rem' }}>
        <p>Vistoria não encontrada neste aparelho.</p>
        <a href="#/">Voltar pra lista</a>
      </div>
    ) : null
  }

  const travada = vistoria.situacao === 'concluida'
  const p = progresso(vistoria)
  const faltam = pendencias(vistoria)

  function concluir() {
    setTentouConcluir(true)
    if (!faltam.length) void acoes.concluir(id)
  }

  return (
    <article className={css.tela}>
      <a href="#/" className={css.voltar}>
        <Icone nome="voltar" />
        Vistorias
      </a>

      <header className={`placa ${css.cabeca}`}>
        <div className={css.linha}>
          <SeloEnvio vistoria={vistoria} />
          <span className={css.versao}>
            versão {vistoria.versao} · {data.format(vistoria.atualizadaEm)}
          </span>
        </div>
        <label>
          <span className="rotulo">Título</span>
          <input
            className="campo-texto"
            value={vistoria.titulo}
            disabled={travada}
            onChange={(e) => void acoes.editar(id, { titulo: e.target.value })}
          />
        </label>
        <label>
          <span className="rotulo">Local</span>
          <input
            className="campo-texto"
            value={vistoria.local}
            disabled={travada}
            placeholder="Ex.: Loja 12, Shopping Estação BH"
            onChange={(e) => void acoes.editar(id, { local: e.target.value })}
          />
        </label>
        <div className={css.progresso}>
          <progress className={css.barra} value={p.respondidos} max={p.total} aria-label="Itens respondidos" />
          <span>
            {p.respondidos}/{p.total}
            {p.problemas > 0 && <b className={css.problemas}> · {p.problemas} com problema</b>}
          </span>
        </div>
      </header>

      {travada && <p className={css.concluida}>✓ Vistoria concluída. Ela fica só pra leitura.</p>}

      <ol className={css.itens}>
        {vistoria.itens.map((item, i) => (
          <ItemChecklist
            key={item.id}
            item={item}
            numero={i + 1}
            travado={travada}
            onResponder={(mudanca) => void acoes.responder(id, item.id, mudanca)}
            onFoto={(arquivo) => acoes.adicionarFoto(id, item.id, arquivo)}
            onRemoverFoto={(fotoId) => void acoes.removerFoto(id, item.id, fotoId)}
          />
        ))}
      </ol>

      {!travada && (
        <footer className={css.rodape}>
          {tentouConcluir && faltam.length > 0 && (
            <ul className={css.faltam} role="alert">
              {faltam.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
          <button className="botao primario" onClick={concluir}>
            <Icone nome="concluir" />
            Concluir vistoria
          </button>
        </footer>
      )}
    </article>
  )
}
