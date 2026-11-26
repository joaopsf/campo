// IndexedDB com uma camada fina de Promise. Três lojas: vistorias, fotos (Blob) e a fila de envio.
// Tudo que a pessoa faz é gravado aqui primeiro; a rede é um detalhe que vem depois.

export type NomeLoja = 'vistorias' | 'fotos' | 'fila'

export interface Foto {
  id: string
  vistoriaId: string
  blob: Blob
  criadaEm: number
}

const NOME = 'campo'
const VERSAO = 1

let conexao: Promise<IDBDatabase> | null = null

function abrir(): Promise<IDBDatabase> {
  conexao ??= new Promise((ok, falha) => {
    const pedido = indexedDB.open(NOME, VERSAO)
    pedido.addEventListener('upgradeneeded', () => {
      const db = pedido.result
      // Migrações por versão: quando VERSAO subir, cada bloco novo entra aqui sem apagar dado.
      if (!db.objectStoreNames.contains('vistorias')) db.createObjectStore('vistorias', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('fotos')) db.createObjectStore('fotos', { keyPath: 'id' }).createIndex('vistoriaId', 'vistoriaId')
      if (!db.objectStoreNames.contains('fila')) db.createObjectStore('fila', { keyPath: 'id' })
    })
    pedido.addEventListener('success', () => ok(pedido.result))
    pedido.addEventListener('error', () => falha(pedido.error))
  })
  return conexao
}

const resultado = <T>(pedido: IDBRequest<T>) =>
  new Promise<T>((ok, falha) => {
    pedido.addEventListener('success', () => ok(pedido.result))
    pedido.addEventListener('error', () => falha(pedido.error))
  })

const concluida = (tx: IDBTransaction) =>
  new Promise<void>((ok, falha) => {
    tx.addEventListener('complete', () => ok())
    tx.addEventListener('error', () => falha(tx.error))
    tx.addEventListener('abort', () => falha(tx.error))
  })

async function loja(nome: NomeLoja, modo: IDBTransactionMode) {
  return (await abrir()).transaction(nome, modo).objectStore(nome)
}

export const todos = async <T>(nome: NomeLoja) => resultado((await loja(nome, 'readonly')).getAll() as IDBRequest<T[]>)
export const pegar = async <T>(nome: NomeLoja, id: string) => resultado((await loja(nome, 'readonly')).get(id) as IDBRequest<T | undefined>)
export const gravar = async <T>(nome: NomeLoja, valor: T) => void (await resultado((await loja(nome, 'readwrite')).put(valor)))
export const apagar = async (nome: NomeLoja, id: string) => void (await resultado((await loja(nome, 'readwrite')).delete(id)))

/**
 * Lê e regrava a fila na MESMA transação: ninguém grava no meio entre a leitura e a escrita,
 * então duas abas (ou o sincronizador e a tela) não perdem a alteração uma da outra.
 */
export async function atualizarFila<T extends { id: string }>(mudar: (fila: T[]) => T[]) {
  const db = await abrir()
  const tx = db.transaction('fila', 'readwrite')
  const fila = tx.objectStore('fila')
  const pedido = fila.getAll() as IDBRequest<T[]>
  pedido.addEventListener('success', () => {
    const antes = pedido.result
    const depois = mudar(antes)
    if (depois === antes) return
    fila.clear()
    for (const item of depois) fila.put(item)
  })
  await concluida(tx)
}

/** Só pros testes: fecha e apaga o banco. */
export async function apagarTudo() {
  if (conexao) (await conexao).close()
  conexao = null
  await resultado(indexedDB.deleteDatabase(NOME))
}
