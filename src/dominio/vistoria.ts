// Regras da vistoria. Funções puras: recebem o estado e devolvem um novo, sem I/O.
// A interface e a sincronização usam estas funções; os testes também.

export type Resposta = 'ok' | 'problema' | 'na'
export type Situacao = 'rascunho' | 'concluida'

export interface Item {
  id: string
  texto: string
  resposta: Resposta | null
  observacao: string
  fotos: string[]
}

export interface Vistoria {
  id: string
  modelo: string
  titulo: string
  local: string
  situacao: Situacao
  itens: Item[]
  criadaEm: number
  atualizadaEm: number
  /** Sobe a cada alteração. O servidor ignora versão menor que a que já tem. */
  versao: number
}

export interface Modelo {
  id: string
  nome: string
  itens: string[]
}

export const MODELOS: Modelo[] = [
  {
    id: 'loja',
    nome: 'Vistoria de loja',
    itens: [
      'Fachada e letreiro limpos e funcionando',
      'Vitrine organizada e iluminada',
      'Extintores no lugar e dentro da validade',
      'Saída de emergência livre e sinalizada',
      'Piso sem dano ou risco de queda',
      'Ar-condicionado funcionando',
      'Banheiro limpo e abastecido',
    ],
  },
  {
    id: 'ar',
    nome: 'Manutenção de ar-condicionado',
    itens: [
      'Filtro limpo ou trocado',
      'Dreno desobstruído, sem vazamento',
      'Serpentina sem sujeira ou corrosão',
      'Temperatura de saída dentro do esperado',
      'Ruído e vibração normais',
      'Fiação e disjuntor sem aquecimento',
    ],
  },
  {
    id: 'obra',
    nome: 'Entrega de obra',
    itens: [
      'Paredes sem trinca ou mancha',
      'Portas e janelas abrindo e travando',
      'Tomadas e interruptores funcionando',
      'Pontos de água sem vazamento',
      'Pintura uniforme e acabamento limpo',
    ],
  },
]

export const novoId = () => crypto.randomUUID()

export function criarVistoria(modelo: Modelo, agora = Date.now()): Vistoria {
  return {
    id: novoId(),
    modelo: modelo.id,
    titulo: modelo.nome,
    local: '',
    situacao: 'rascunho',
    itens: modelo.itens.map((texto) => ({ id: novoId(), texto, resposta: null, observacao: '', fotos: [] })),
    criadaEm: agora,
    atualizadaEm: agora,
    versao: 1,
  }
}

export class VistoriaTravada extends Error {
  constructor() {
    super('Vistoria concluída não pode ser alterada.')
  }
}

/** Aplica uma alteração e carimba versão e data. Concluída é somente leitura. */
export function alterar(v: Vistoria, mudanca: (v: Vistoria) => Partial<Vistoria>, agora = Date.now()): Vistoria {
  if (v.situacao === 'concluida') throw new VistoriaTravada()
  return { ...v, ...mudanca(v), atualizadaEm: agora, versao: v.versao + 1 }
}

export function alterarItem(v: Vistoria, itemId: string, mudanca: Partial<Omit<Item, 'id' | 'texto'>>, agora = Date.now()): Vistoria {
  return alterar(v, (atual) => ({ itens: atual.itens.map((i) => (i.id === itemId ? { ...i, ...mudanca } : i)) }), agora)
}

export function progresso(v: Vistoria) {
  const respondidos = v.itens.filter((i) => i.resposta !== null).length
  const problemas = v.itens.filter((i) => i.resposta === 'problema').length
  return { respondidos, total: v.itens.length, problemas, fracao: v.itens.length ? respondidos / v.itens.length : 0 }
}

/** O que falta pra poder concluir. Lista vazia = pode concluir. */
export function pendencias(v: Vistoria): string[] {
  const faltam: string[] = []
  if (!v.local.trim()) faltam.push('Informe o local da vistoria.')
  const semResposta = v.itens.filter((i) => i.resposta === null).length
  if (semResposta) faltam.push(semResposta === 1 ? 'Falta responder 1 item.' : `Faltam responder ${semResposta} itens.`)
  for (const i of v.itens) {
    if (i.resposta === 'problema' && !i.observacao.trim() && !i.fotos.length)
      faltam.push(`Descreva ou fotografe o problema em "${i.texto}".`)
  }
  return faltam
}

export function concluir(v: Vistoria, agora = Date.now()): Vistoria {
  const faltam = pendencias(v)
  if (faltam.length) throw new Error(faltam[0])
  return alterar(v, () => ({ situacao: 'concluida' }), agora)
}
