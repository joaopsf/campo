// De onde vem o selo de cada vistoria ("na nuvem", "na fila", "tentando de novo em 4s"...).
// Função pura: recebe a vistoria, a fila e o que a nuvem tem, e decide.
import type { Vistoria } from '../dominio/vistoria'
import type { Operacao } from '../sync/fila'
import type { RegistroNaNuvem } from '../sync/servidor'

export type SituacaoEnvio =
  | { tipo: 'nuvem' }
  | { tipo: 'fila'; pendentes: number }
  | { tipo: 'tentando'; emSegundos: number; erro: string }
  | { tipo: 'recusada'; erro: string }

export function situacaoDoEnvio(v: Vistoria, fila: Operacao[], nuvem: RegistroNaNuvem[], agora: number): SituacaoEnvio {
  const minhas = fila.filter((o) => o.vistoriaId === v.id)
  const recusada = minhas.find((o) => o.recusada)
  if (recusada) return { tipo: 'recusada', erro: recusada.ultimoErro ?? 'Recusada pelo servidor' }
  const falhando = minhas.find((o) => o.tentativas > 0)
  if (falhando)
    return { tipo: 'tentando', emSegundos: Math.max(0, Math.ceil((falhando.proximaEm - agora) / 1000)), erro: falhando.ultimoErro ?? '' }
  if (minhas.length) return { tipo: 'fila', pendentes: minhas.length }
  const naNuvem = nuvem.find((n) => n.id === v.id)
  return naNuvem && naNuvem.versao >= v.versao ? { tipo: 'nuvem' } : { tipo: 'fila', pendentes: 1 }
}

export function textoDaSituacao(s: SituacaoEnvio): string {
  switch (s.tipo) {
    case 'nuvem':
      return 'Na nuvem'
    case 'fila':
      return 'Salvo no aparelho'
    case 'tentando':
      return s.emSegundos ? `Tentando de novo em ${s.emSegundos}s` : 'Enviando…'
    case 'recusada':
      return 'Recusada'
  }
}
