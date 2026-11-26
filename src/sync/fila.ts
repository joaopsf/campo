// Fila de envio (outbox). Funções puras sobre a lista de operações; quem grava e envia é o sincronizador.

export type TipoOperacao = 'salvar' | 'foto'

export interface Operacao {
  id: string
  tipo: TipoOperacao
  vistoriaId: string
  /** Só em 'foto'. */
  fotoId?: string
  criadaEm: number
  tentativas: number
  /** Antes disso não tenta de novo (backoff). */
  proximaEm: number
  ultimoErro?: string
  /** Recusa definitiva do servidor: não adianta tentar de novo. */
  recusada?: boolean
}

export const ATRASO_INICIAL = 1_000
export const ATRASO_MAXIMO = 30_000

/**
 * Coloca na fila evitando trabalho repetido: 'salvar' sempre envia o estado mais recente da
 * vistoria (lido na hora do envio), então se já existe um 'salvar' pendente dela, não precisa de outro.
 * Também reabre um 'salvar' recusado, porque a pessoa mudou a vistoria depois da recusa.
 */
export function enfileirar(fila: Operacao[], op: Operacao): Operacao[] {
  if (op.tipo === 'salvar') {
    const existente = fila.find((o) => o.tipo === 'salvar' && o.vistoriaId === op.vistoriaId)
    if (existente) {
      if (!existente.recusada) return fila
      return fila.map((o) =>
        o === existente ? { ...o, recusada: false, tentativas: 0, proximaEm: op.criadaEm, ultimoErro: undefined } : o,
      )
    }
  }
  if (op.tipo === 'foto' && fila.some((o) => o.tipo === 'foto' && o.fotoId === op.fotoId)) return fila
  return [...fila, op]
}

/**
 * Backoff exponencial com jitter: 1s, 2s, 4s... até 30s, e um sorteio entre 50% e 100% do valor
 * pra que vários aparelhos voltando da queda ao mesmo tempo não batam juntos no servidor.
 */
export function atraso(tentativas: number, sorteio: number): number {
  const base = Math.min(ATRASO_MAXIMO, ATRASO_INICIAL * 2 ** Math.max(0, tentativas - 1))
  return Math.round(base * (0.5 + sorteio * 0.5))
}

export const ordenar = (fila: Operacao[]) => fila.toSorted((a, b) => a.criadaEm - b.criadaEm)

/** 'salvar' espera as fotos pendentes da mesma vistoria: a nuvem nunca aponta pra foto que não tem. */
const esperandoFoto = (fila: Operacao[], op: Operacao) =>
  op.tipo === 'salvar' && fila.some((o) => o.tipo === 'foto' && o.vistoriaId === op.vistoriaId && !o.recusada)

/** Próxima operação pronta pra enviar agora, por ordem de chegada, ou null. */
export function proxima(fila: Operacao[], agora: number): Operacao | null {
  return ordenar(fila).find((o) => !o.recusada && o.proximaEm <= agora && !esperandoFoto(fila, o)) ?? null
}

/**
 * Quando vale acordar de novo pra tentar (a menor espera pendente), ou null se não há nada.
 * Ignora 'salvar' bloqueado esperando foto: senão ele, já vencido, faria o despertador disparar
 * em 0 ms sem parar enquanto a foto está em backoff.
 */
export function proximoDespertar(fila: Operacao[]): number | null {
  const esperas = fila.filter((o) => !o.recusada && !esperandoFoto(fila, o)).map((o) => o.proximaEm)
  return esperas.length ? Math.min(...esperas) : null
}

export function falhou(op: Operacao, erro: string, agora: number, sorteio: number): Operacao {
  const tentativas = op.tentativas + 1
  return { ...op, tentativas, ultimoErro: erro, proximaEm: agora + atraso(tentativas, sorteio) }
}

export function recusou(op: Operacao, erro: string): Operacao {
  return { ...op, tentativas: op.tentativas + 1, ultimoErro: erro, recusada: true }
}
