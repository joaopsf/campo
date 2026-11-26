import { describe, expect, it } from 'vitest'
import { MODELOS, criarVistoria } from '../dominio/vistoria'
import type { Operacao } from '../sync/fila'
import type { RegistroNaNuvem } from '../sync/servidor'
import { situacaoDoEnvio, textoDaSituacao } from './situacao'

const v = { ...criarVistoria(MODELOS[0]!), versao: 3 }
const op = (p: Partial<Operacao> = {}): Operacao => ({
  id: 'o',
  tipo: 'salvar',
  vistoriaId: v.id,
  criadaEm: 0,
  tentativas: 0,
  proximaEm: 0,
  ...p,
})
const nuvem = (versao: number): RegistroNaNuvem[] => [
  { id: v.id, titulo: '', local: '', situacao: 'rascunho', versao, itens: 0, fotos: 0, recebidaEm: 0 },
]

describe('situacaoDoEnvio', () => {
  it('na nuvem só quando a nuvem tem a versão do aparelho', () => {
    expect(situacaoDoEnvio(v, [], nuvem(3), 0)).toEqual({ tipo: 'nuvem' })
    expect(situacaoDoEnvio(v, [], nuvem(2), 0).tipo).toBe('fila')
    expect(situacaoDoEnvio(v, [], [], 0).tipo).toBe('fila')
  })

  it('em backoff mostra a contagem regressiva arredondada pra cima', () => {
    const s = situacaoDoEnvio(v, [op({ tentativas: 2, proximaEm: 4200, ultimoErro: '503' })], [], 1000)
    expect(s).toEqual({ tipo: 'tentando', emSegundos: 4, erro: '503' })
    expect(textoDaSituacao(s)).toBe('Tentando de novo em 4s')
  })

  it('recusa tem prioridade sobre o resto', () => {
    const s = situacaoDoEnvio(v, [op({ tentativas: 1 }), op({ id: 'b', recusada: true, ultimoErro: 'Título vazio (422)' })], nuvem(3), 0)
    expect(s).toEqual({ tipo: 'recusada', erro: 'Título vazio (422)' })
  })
})
