import { describe, expect, it } from 'vitest'
import { ATRASO_MAXIMO, atraso, enfileirar, falhou, proxima, proximoDespertar, recusou, type Operacao } from './fila'

let seq = 0
const op = (parcial: Partial<Operacao> = {}): Operacao => ({
  id: `op${++seq}`,
  tipo: 'salvar',
  vistoriaId: 'v1',
  criadaEm: seq,
  tentativas: 0,
  proximaEm: 0,
  ...parcial,
})

describe('enfileirar', () => {
  it('não duplica salvar da mesma vistoria', () => {
    const fila = enfileirar([], op())
    expect(enfileirar(fila, op())).toBe(fila)
    expect(enfileirar(fila, op({ vistoriaId: 'v2' }))).toHaveLength(2)
  })

  it('não duplica a mesma foto', () => {
    const fila = enfileirar([], op({ tipo: 'foto', fotoId: 'f1' }))
    expect(enfileirar(fila, op({ tipo: 'foto', fotoId: 'f1' }))).toBe(fila)
    expect(enfileirar(fila, op({ tipo: 'foto', fotoId: 'f2' }))).toHaveLength(2)
  })

  it('reabre um salvar recusado quando a vistoria muda de novo', () => {
    const recusada = recusou(op(), 'Título vazio')
    const [reaberta] = enfileirar([recusada], op({ criadaEm: 50 }))
    expect(reaberta).toMatchObject({ id: recusada.id, recusada: false, tentativas: 0, proximaEm: 50 })
  })
})

describe('atraso', () => {
  it('dobra a cada tentativa e para no teto', () => {
    expect([1, 2, 3, 4].map((t) => atraso(t, 1))).toEqual([1000, 2000, 4000, 8000])
    expect(atraso(20, 1)).toBe(ATRASO_MAXIMO)
  })
  it('o sorteio espalha entre 50% e 100%', () => {
    expect(atraso(3, 0)).toBe(2000)
    expect(atraso(3, 0.5)).toBe(3000)
  })
})

describe('proxima', () => {
  it('respeita a ordem de chegada e o backoff', () => {
    const a = op({ vistoriaId: 'a', criadaEm: 1, proximaEm: 500 })
    const b = op({ vistoriaId: 'b', criadaEm: 2 })
    expect(proxima([a, b], 100)).toBe(b)
    expect(proxima([a, b], 500)).toBe(a)
  })

  it('pula recusadas', () => {
    expect(proxima([recusou(op(), 'x')], 0)).toBeNull()
  })

  it('salvar espera as fotos pendentes da mesma vistoria', () => {
    const salvar = op({ criadaEm: 1 })
    const foto = op({ tipo: 'foto', fotoId: 'f1', criadaEm: 2, proximaEm: 5000 })
    expect(proxima([salvar, foto], 100)).toBeNull()
    expect(proxima([salvar, foto], 5000)).toBe(foto)
    expect(proxima([salvar, recusou(foto, 'grande')], 100)).toBe(salvar)
  })
})

describe('proximoDespertar', () => {
  it('é a menor espera entre as que não estão bloqueadas', () => {
    const salvar = op({ criadaEm: 1, proximaEm: 0 })
    const foto = op({ tipo: 'foto', fotoId: 'f1', criadaEm: 2, proximaEm: 4000 })
    expect(proximoDespertar([salvar, foto])).toBe(4000)
    expect(proximoDespertar([])).toBeNull()
  })
})

describe('falhou', () => {
  it('conta a tentativa, guarda o erro e agenda pelo backoff', () => {
    expect(falhou(op({ tentativas: 2 }), '503', 10_000, 1)).toMatchObject({ tentativas: 3, ultimoErro: '503', proximaEm: 14_000 })
  })
})
