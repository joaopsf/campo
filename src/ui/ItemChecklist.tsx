import { useId, useState } from 'react'
import type { Item, Resposta } from '../dominio/vistoria'
import { useFotoUrl } from '../lib/ganchos'
import css from './ItemChecklist.module.css'
import { Icone } from './Icone'

const OPCOES: { valor: Resposta; rotulo: string }[] = [
  { valor: 'ok', rotulo: 'OK' },
  { valor: 'problema', rotulo: 'Problema' },
  { valor: 'na', rotulo: 'Não se aplica' },
]

export interface PropsItem {
  item: Item
  numero: number
  travado: boolean
  onResponder: (mudanca: Partial<Omit<Item, 'id' | 'texto'>>) => void
  onFoto: (arquivo: File) => Promise<void>
  onRemoverFoto: (fotoId: string) => void
}

export function ItemChecklist({ item, numero, travado, onResponder, onFoto, onRemoverFoto }: PropsItem) {
  const id = useId()
  const [enviando, setEnviando] = useState(false)
  const mostrarDetalhe = item.resposta === 'problema' || item.observacao || item.fotos.length > 0

  async function escolherFotos(arquivos: FileList | null) {
    if (!arquivos?.length) return
    setEnviando(true)
    try {
      for (const a of arquivos) await onFoto(a)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <li className={`placa ${css.item} ${item.resposta ? css[item.resposta] : ''}`}>
      <fieldset disabled={travado} className={css.grupo}>
        <legend className={css.texto}>
          <span className={css.numero}>{numero}</span>
          {item.texto}
        </legend>
        <div className={css.opcoes}>
          {OPCOES.map((o) => (
            <label key={o.valor} className={`${css.opcao} ${css[`op-${o.valor}`]}`}>
              <input
                type="radio"
                name={id}
                value={o.valor}
                checked={item.resposta === o.valor}
                onChange={() => onResponder({ resposta: o.valor })}
              />
              <span>{o.rotulo}</span>
            </label>
          ))}
        </div>

        {mostrarDetalhe && (
          <div className={css.detalhe}>
            <label className="sr" htmlFor={`${id}-obs`}>
              Observação sobre “{item.texto}”
            </label>
            <textarea
              id={`${id}-obs`}
              className="campo-texto"
              rows={2}
              placeholder={item.resposta === 'problema' ? 'O que está errado? (ou tire uma foto)' : 'Observação'}
              value={item.observacao}
              onChange={(e) => onResponder({ observacao: e.target.value })}
            />
          </div>
        )}

        <div className={css.fotos}>
          {item.fotos.map((f, i) => (
            <Miniatura
              key={f}
              id={f}
              rotulo={`Foto ${i + 1} de “${item.texto}”`}
              podeRemover={!travado}
              onRemover={() => onRemoverFoto(f)}
            />
          ))}
          {!travado && (
            <label className={`botao pequeno ${css.adicionar}`}>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="sr"
                onChange={(e) => void escolherFotos(e.target.files)}
              />
              <Icone nome="foto" />
              {enviando ? 'Guardando…' : 'Foto'}
            </label>
          )}
        </div>
      </fieldset>
    </li>
  )
}

function Miniatura({ id, rotulo, podeRemover, onRemover }: { id: string; rotulo: string; podeRemover: boolean; onRemover: () => void }) {
  const url = useFotoUrl(id)
  return (
    <figure className={css.miniatura}>
      {url ? <img src={url} alt={rotulo} /> : <span className={css.carregando} aria-label="Carregando foto" />}
      {podeRemover && (
        <button type="button" className={css.remover} onClick={onRemover} aria-label={`Remover ${rotulo}`}>
          ×
        </button>
      )}
    </figure>
  )
}
