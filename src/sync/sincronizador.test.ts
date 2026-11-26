import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import * as banco from '../dados/banco'
import { MODELOS, alterar, criarVistoria, type Vistoria } from '../dominio/vistoria'
import type { Operacao } from './fila'
import { criarServidor, type CondicaoDaRede, type Servidor } from './servidor'
import { Sincronizador, type Relogio } from './sincronizador'

/** Relógio de mentira: o tempo só anda quando o teste manda. */
function relogioDeTeste() {
  let agora = 1_000_000
  let timers: { quando: number; fn: () => void }[] = []
  const relogio: Relogio = {
    agora: () => agora,
    esperar: (fn, ms) => {
      const t = { quando: agora + ms, fn }
      timers.push(t)
      return () => void (timers = timers.filter((x) => x !== t))
    },
  }
  return {
    relogio,
    pendentes: () => timers.map((t) => t.quando - agora),
    async avancar(ms: number) {
      agora += ms
      const vencidos = timers.filter((t) => t.quando <= agora)
      timers = timers.filter((t) => t.quando > agora)
      vencidos.forEach((t) => t.fn())
      await esvaziar()
    },
  }
}

/** Espera a rodada de envio em andamento terminar (sem dormir um tempo chutado). */
const esvaziar = () => sync.ocioso()

let rede: CondicaoDaRede
let servidor: Servidor
let tempo: ReturnType<typeof relogioDeTeste>
let sync: Sincronizador

async function guardar(v: Vistoria) {
  await banco.gravar('vistorias', v)
  await sync.enfileirar('salvar', v.id)
  await esvaziar()
}
const fila = () => banco.todos<Operacao>('fila')

beforeEach(() => {
  localStorage.clear()
  rede = { semInternet: false, instavel: false }
  servidor = criarServidor({ rede: () => rede, latencia: () => 0, sorteio: () => 0 })
  tempo = relogioDeTeste()
  sync = new Sincronizador(servidor, tempo.relogio, () => 1)
})
afterEach(() => banco.apagarTudo())

describe('Sincronizador', () => {
  it('com internet, envia e esvazia a fila', async () => {
    const v = criarVistoria(MODELOS[0]!)
    await guardar(v)
    expect(await fila()).toEqual([])
    expect(servidor.listar()).toMatchObject([{ id: v.id, versao: 1 }])
  })

  it('sem internet, guarda no aparelho e tenta de novo com backoff', async () => {
    rede.semInternet = true
    const v = criarVistoria(MODELOS[0]!)
    await guardar(v)

    const [op] = await fila()
    expect(op).toMatchObject({ tentativas: 1, ultimoErro: 'Sem conexão' })
    expect(tempo.pendentes()).toEqual([1000])

    await tempo.avancar(1000)
    expect((await fila())[0]!.tentativas).toBe(2)
    expect(tempo.pendentes()).toEqual([2000])

    rede.semInternet = false
    await tempo.avancar(2000)
    expect(await fila()).toEqual([])
    expect(servidor.listar()).toHaveLength(1)
  })

  it('"tentar agora" fura o backoff', async () => {
    rede.semInternet = true
    await guardar(criarVistoria(MODELOS[0]!))
    rede.semInternet = false
    await sync.tentarAgora()
    await esvaziar()
    expect(await fila()).toEqual([])
  })

  it('várias edições offline viram um envio só, com a versão mais nova', async () => {
    rede.semInternet = true
    let v = criarVistoria(MODELOS[0]!)
    await guardar(v)
    for (const local of ['A', 'B', 'C']) {
      v = alterar(v, () => ({ local }))
      await guardar(v)
    }
    expect(await fila()).toHaveLength(1)
    rede.semInternet = false
    await sync.tentarAgora()
    await esvaziar()
    expect(servidor.listar()).toMatchObject([{ local: 'C', versao: 4 }])
  })

  it('recusa definitiva para de tentar e fica visível na fila', async () => {
    const v = { ...criarVistoria(MODELOS[0]!), titulo: '  ' }
    await guardar(v)
    const [op] = await fila()
    expect(op).toMatchObject({ recusada: true, ultimoErro: 'Título vazio (422)' })
    expect(tempo.pendentes()).toEqual([])
  })

  it('envia a foto antes da vistoria que aponta pra ela', async () => {
    rede.semInternet = true
    const v = criarVistoria(MODELOS[0]!)
    await banco.gravar('fotos', { id: 'f1', vistoriaId: v.id, blob: new Blob(['x']), criadaEm: 0 })
    await guardar(v)
    await sync.enfileirar('foto', v.id, 'f1')
    await esvaziar()

    const ordem: string[] = []
    const original = { ...servidor }
    servidor.enviarFoto = async (...a) => (ordem.push('foto'), original.enviarFoto(...a))
    servidor.salvarVistoria = async (x) => (ordem.push('salvar'), original.salvarVistoria(x))

    rede.semInternet = false
    await sync.tentarAgora()
    await esvaziar()
    expect(ordem).toEqual(['foto', 'salvar'])
    expect(await fila()).toEqual([])
  })

  it('edição durante o envio não se perde', async () => {
    let v = criarVistoria(MODELOS[0]!)
    await banco.gravar('vistorias', v)
    const salvar = servidor.salvarVistoria
    servidor.salvarVistoria = async (x) => {
      // Enquanto a versão 1 sobe, a pessoa edita e a versão 2 vai pro aparelho.
      if (x.versao === 1) {
        v = alterar(v, () => ({ local: 'editado no meio' }))
        await banco.gravar('vistorias', v)
      }
      return salvar(x)
    }
    await sync.enfileirar('salvar', v.id)
    await esvaziar()
    expect(await fila()).toEqual([])
    expect(servidor.listar()).toMatchObject([{ versao: 2, local: 'editado no meio' }])
  })
})
