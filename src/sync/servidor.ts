// Servidor simulado. O app roda no GitHub Pages, sem back-end, então a "nuvem" mora no
// localStorage, separada dos dados do aparelho (IndexedDB). O contrato é o de uma API real:
// pode demorar, pode cair, pode recusar, e é idempotente.
import type { Vistoria } from '../dominio/vistoria'

/** Falha passageira (rede, 5xx): vale tentar de novo. */
export class ErroDeRede extends Error {}
/** Recusa definitiva (4xx): tentar de novo não muda nada. */
export class ErroRecusado extends Error {}

export interface CondicaoDaRede {
  semInternet: boolean
  instavel: boolean
}

export interface RegistroNaNuvem {
  id: string
  titulo: string
  local: string
  situacao: Vistoria['situacao']
  versao: number
  itens: number
  fotos: number
  recebidaEm: number
}

interface Estado {
  vistorias: Record<string, RegistroNaNuvem>
  fotos: Record<string, { bytes: number; vistoriaId: string }>
}

export interface Servidor {
  salvarVistoria(v: Vistoria): Promise<{ versao: number }>
  enviarFoto(id: string, vistoriaId: string, blob: Blob): Promise<void>
  listar(): RegistroNaNuvem[]
  limpar(): void
}

export interface OpcoesDoServidor {
  rede: () => CondicaoDaRede
  latencia?: () => number
  sorteio?: () => number
  agora?: () => number
  chave?: string
  /** Chance de falhar com a rede instável. */
  chanceDeFalha?: number
}

const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024

export function criarServidor({
  rede,
  latencia = () => 250 + Math.random() * 450,
  sorteio = Math.random,
  agora = Date.now,
  chave = 'campo:nuvem:v1',
  chanceDeFalha = 0.4,
}: OpcoesDoServidor): Servidor {
  const ler = (): Estado => JSON.parse(localStorage.getItem(chave) ?? 'null') ?? { vistorias: {}, fotos: {} }
  const escrever = (e: Estado) => localStorage.setItem(chave, JSON.stringify(e))

  async function chamada() {
    if (rede().semInternet) throw new ErroDeRede('Sem conexão')
    await new Promise((ok) => setTimeout(ok, latencia()))
    if (rede().semInternet) throw new ErroDeRede('A conexão caiu no meio do envio')
    if (rede().instavel && sorteio() < chanceDeFalha) throw new ErroDeRede('Servidor não respondeu (503)')
  }

  return {
    async salvarVistoria(v) {
      await chamada()
      if (!v.titulo.trim()) throw new ErroRecusado('Título vazio (422)')
      const estado = ler()
      const atual = estado.vistorias[v.id]
      // Idempotente e à prova de ordem: versão igual ou mais velha que a guardada é ignorada.
      if (atual && atual.versao >= v.versao) return { versao: atual.versao }
      estado.vistorias[v.id] = {
        id: v.id,
        titulo: v.titulo,
        local: v.local,
        situacao: v.situacao,
        versao: v.versao,
        itens: v.itens.filter((i) => i.resposta).length,
        fotos: v.itens.reduce((n, i) => n + i.fotos.length, 0),
        recebidaEm: agora(),
      }
      escrever(estado)
      return { versao: v.versao }
    },

    async enviarFoto(id, vistoriaId, blob) {
      await chamada()
      if (blob.size > TAMANHO_MAXIMO_FOTO) throw new ErroRecusado('Foto acima de 5 MB (413)')
      const estado = ler()
      // O id da foto é a chave de idempotência: reenviar não duplica.
      estado.fotos[id] ??= { bytes: blob.size, vistoriaId }
      escrever(estado)
    },

    listar: () => Object.values(ler().vistorias).toSorted((a, b) => b.recebidaEm - a.recebidaEm),
    limpar: () => localStorage.removeItem(chave),
  }
}
