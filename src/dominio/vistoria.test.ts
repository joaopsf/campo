import { describe, expect, it } from 'vitest'
import { MODELOS, VistoriaTravada, alterar, alterarItem, concluir, criarVistoria, pendencias, progresso } from './vistoria'

const modelo = MODELOS[0]!
const nova = () => criarVistoria(modelo, 1000)

function respondida() {
  let v = alterar(nova(), () => ({ local: 'Loja 12, Shopping Estação' }), 2000)
  for (const i of v.itens) v = alterarItem(v, i.id, { resposta: 'ok' }, 3000)
  return v
}

describe('criarVistoria', () => {
  it('copia os itens do modelo, sem resposta, na versão 1', () => {
    const v = nova()
    expect(v.itens.map((i) => i.texto)).toEqual(modelo.itens)
    expect(v.itens.every((i) => i.resposta === null)).toBe(true)
    expect(v).toMatchObject({ situacao: 'rascunho', versao: 1, criadaEm: 1000, titulo: modelo.nome })
  })
})

describe('alterar', () => {
  it('sobe a versão e a data a cada mudança, sem mexer no original', () => {
    const v = nova()
    const depois = alterarItem(v, v.itens[0]!.id, { resposta: 'problema', observacao: 'letreiro apagado' }, 5000)
    expect(depois.versao).toBe(2)
    expect(depois.atualizadaEm).toBe(5000)
    expect(depois.itens[0]).toMatchObject({ resposta: 'problema', observacao: 'letreiro apagado' })
    expect(v.itens[0]!.resposta).toBeNull()
  })

  it('vistoria concluída fica travada', () => {
    const v = concluir(respondida(), 4000)
    expect(() => alterar(v, () => ({ local: 'outro' }))).toThrow(VistoriaTravada)
  })
})

describe('progresso', () => {
  it('conta respondidos e problemas', () => {
    let v = nova()
    v = alterarItem(v, v.itens[0]!.id, { resposta: 'ok' })
    v = alterarItem(v, v.itens[1]!.id, { resposta: 'problema' })
    v = alterarItem(v, v.itens[2]!.id, { resposta: 'na' })
    expect(progresso(v)).toMatchObject({ respondidos: 3, problemas: 1, total: modelo.itens.length })
  })
})

describe('pendencias e concluir', () => {
  it('lista tudo que falta, em português', () => {
    const v = nova()
    expect(pendencias(v)).toEqual(['Informe o local da vistoria.', `Faltam responder ${modelo.itens.length} itens.`])
  })

  it('problema precisa de observação ou foto', () => {
    let v = respondida()
    const item = v.itens[2]!
    v = alterarItem(v, item.id, { resposta: 'problema' })
    expect(pendencias(v)).toEqual([`Descreva ou fotografe o problema em "${item.texto}".`])
    expect(() => concluir(v)).toThrow(/Descreva ou fotografe/)
    expect(pendencias(alterarItem(v, item.id, { fotos: ['f1'] }))).toEqual([])
    expect(pendencias(alterarItem(v, item.id, { observacao: 'vencido em 10/2026' }))).toEqual([])
  })

  it('conclui quando não falta nada', () => {
    const v = concluir(respondida(), 9000)
    expect(v.situacao).toBe('concluida')
    expect(v.atualizadaEm).toBe(9000)
  })
})
