// Estado do app num lugar só, lido pelo React com useSyncExternalStore.
// Regra: toda ação grava no aparelho primeiro (IndexedDB) e só depois entra na fila de envio.
import { useSyncExternalStore } from 'react'
import * as banco from '../dados/banco'
import { alterar, alterarItem, concluir, criarVistoria, novoId, type Item, type Modelo, type Vistoria } from '../dominio/vistoria'
import { comprimirFoto } from '../lib/imagem'
import type { Operacao } from '../sync/fila'
import { criarServidor, type CondicaoDaRede, type RegistroNaNuvem } from '../sync/servidor'
import { Sincronizador } from '../sync/sincronizador'

export interface Estado {
  carregado: boolean
  vistorias: Vistoria[]
  fila: Operacao[]
  nuvem: RegistroNaNuvem[]
  rede: CondicaoDaRede & { navegadorOffline: boolean }
}

let estado: Estado = {
  carregado: false,
  vistorias: [],
  fila: [],
  nuvem: [],
  rede: { semInternet: false, instavel: false, navegadorOffline: typeof navigator !== 'undefined' && !navigator.onLine },
}
const ouvintes = new Set<() => void>()

function mudar(parcial: Partial<Estado>) {
  estado = { ...estado, ...parcial }
  for (const fn of ouvintes) fn()
}

const servidor = criarServidor({
  rede: () => ({ semInternet: estado.rede.semInternet || estado.rede.navegadorOffline, instavel: estado.rede.instavel }),
})
const sync = new Sincronizador(servidor)

const recentesPrimeiro = (a: Vistoria, b: Vistoria) => b.atualizadaEm - a.atualizadaEm

async function recarregarFila() {
  mudar({ fila: await banco.todos<Operacao>('fila'), nuvem: servidor.listar() })
}

export async function iniciar() {
  sync.ouvir(() => void recarregarFila())
  const vistorias = (await banco.todos<Vistoria>('vistorias')).toSorted(recentesPrimeiro)
  mudar({ carregado: true, vistorias })
  await recarregarFila()
  addEventListener('online', () => {
    mudar({ rede: { ...estado.rede, navegadorOffline: false } })
    void sync.tentarAgora()
  })
  addEventListener('offline', () => mudar({ rede: { ...estado.rede, navegadorOffline: true } }))
  void sync.sincronizar()
}

async function guardar(v: Vistoria) {
  // A tela reage na hora; a gravação e o envio vêm em seguida.
  mudar({ vistorias: [v, ...estado.vistorias.filter((x) => x.id !== v.id)].toSorted(recentesPrimeiro) })
  await banco.gravar('vistorias', v)
  await sync.enfileirar('salvar', v.id)
}

const atual = (id: string) => {
  const v = estado.vistorias.find((x) => x.id === id)
  if (!v) throw new Error('Vistoria não encontrada')
  return v
}

export const acoes = {
  async criar(modelo: Modelo) {
    const v = criarVistoria(modelo)
    await guardar(v)
    return v.id
  },
  editar: (id: string, campos: Partial<Pick<Vistoria, 'titulo' | 'local'>>) => guardar(alterar(atual(id), () => campos)),
  responder: (id: string, itemId: string, mudanca: Partial<Omit<Item, 'id' | 'texto'>>) => guardar(alterarItem(atual(id), itemId, mudanca)),
  concluir: (id: string) => guardar(concluir(atual(id))),

  async adicionarFoto(id: string, itemId: string, arquivo: File) {
    const blob = await comprimirFoto(arquivo)
    const foto: banco.Foto = { id: novoId(), vistoriaId: id, blob, criadaEm: Date.now() }
    await banco.gravar('fotos', foto)
    // A foto entra na fila antes do 'salvar': assim o envio nunca pega a vistoria apontando pra ela sem ela.
    await sync.enfileirar('foto', id, foto.id)
    const item = atual(id).itens.find((i) => i.id === itemId)!
    await guardar(alterarItem(atual(id), itemId, { fotos: [...item.fotos, foto.id] }))
  },

  async removerFoto(id: string, itemId: string, fotoId: string) {
    const item = atual(id).itens.find((i) => i.id === itemId)!
    await guardar(alterarItem(atual(id), itemId, { fotos: item.fotos.filter((f) => f !== fotoId) }))
    await banco.apagar('fotos', fotoId)
  },

  definirRede(rede: Partial<CondicaoDaRede>) {
    const voltou = estado.rede.semInternet && rede.semInternet === false
    mudar({ rede: { ...estado.rede, ...rede } })
    if (voltou || rede.instavel === false) void sync.tentarAgora()
  },

  tentarAgora: () => sync.tentarAgora(),

  async recomecar() {
    servidor.limpar()
    await banco.apagarTudo()
    mudar({ vistorias: [], fila: [], nuvem: [] })
  },
}

const assinar = (fn: () => void) => {
  ouvintes.add(fn)
  return () => void ouvintes.delete(fn)
}

export function useEstado<T>(seletor: (e: Estado) => T): T {
  return useSyncExternalStore(assinar, () => seletor(estado))
}
