// Esvazia a fila de envio quando dá. Roda uma rodada por vez, para na primeira falha de rede
// (se a rede caiu, as próximas também cairiam) e agenda a próxima tentativa pelo backoff.
import * as banco from '../dados/banco'
import { novoId, type Vistoria } from '../dominio/vistoria'
import { enfileirar, falhou, proxima, proximoDespertar, recusou, type Operacao, type TipoOperacao } from './fila'
import { ErroRecusado, type Servidor } from './servidor'

export interface Relogio {
  agora(): number
  /** Agenda e devolve a função que cancela. */
  esperar(fn: () => void, ms: number): () => void
}

export const relogioReal: Relogio = {
  agora: () => Date.now(),
  esperar: (fn, ms) => {
    const t = setTimeout(fn, ms)
    return () => clearTimeout(t)
  },
}

export class Sincronizador {
  private rodada: Promise<void> | null = null
  private pedidoDuranteRodada = false
  private cancelarEspera: (() => void) | null = null
  private readonly ouvintes = new Set<() => void>()

  private readonly servidor: Servidor
  private readonly relogio: Relogio
  private readonly sorteio: () => number

  constructor(servidor: Servidor, relogio: Relogio = relogioReal, sorteio: () => number = Math.random) {
    this.servidor = servidor
    this.relogio = relogio
    this.sorteio = sorteio
  }

  /** Avisa a tela quando a fila muda. Devolve a função pra parar de ouvir. */
  ouvir(fn: () => void) {
    this.ouvintes.add(fn)
    return () => void this.ouvintes.delete(fn)
  }

  private avisar() {
    for (const fn of this.ouvintes) fn()
  }

  async enfileirar(tipo: TipoOperacao, vistoriaId: string, fotoId?: string) {
    const agora = this.relogio.agora()
    const op: Operacao = { id: novoId(), tipo, vistoriaId, fotoId, criadaEm: agora, tentativas: 0, proximaEm: agora }
    await banco.atualizarFila<Operacao>((fila) => enfileirar(fila, op))
    this.avisar()
    void this.sincronizar()
  }

  /** Tira da espera tudo que está em backoff e tenta já (botão "tentar agora", volta da internet). */
  async tentarAgora() {
    const agora = this.relogio.agora()
    await banco.atualizarFila<Operacao>((fila) => fila.map((o) => (o.recusada ? o : { ...o, proximaEm: Math.min(o.proximaEm, agora) })))
    await this.sincronizar()
  }

  /**
   * Envia o que estiver pronto. Pode ser chamado à vontade: só uma rodada roda por vez, e um
   * pedido que chega no meio dela vira mais uma rodada logo em seguida (nada fica pra trás).
   */
  sincronizar(): Promise<void> {
    if (this.rodada) {
      this.pedidoDuranteRodada = true
      return this.rodada
    }
    this.rodada = this.rodar().finally(() => {
      this.rodada = null
      if (this.pedidoDuranteRodada) {
        this.pedidoDuranteRodada = false
        void this.sincronizar()
      }
    })
    return this.rodada
  }

  /** Resolve quando não há rodada em andamento. */
  async ocioso() {
    while (this.rodada) await this.rodada
  }

  private async rodar() {
    this.cancelarEspera?.()
    this.cancelarEspera = null
    for (;;) {
      const fila = await banco.todos<Operacao>('fila')
      const op = proxima(fila, this.relogio.agora())
      if (!op) break
      const seguir = await this.enviar(op)
      this.avisar()
      if (!seguir) break
    }
    this.agendar(await banco.todos<Operacao>('fila'))
  }

  private agendar(fila: Operacao[]) {
    const quando = proximoDespertar(fila)
    if (quando === null) return
    this.cancelarEspera = this.relogio.esperar(() => void this.sincronizar(), Math.max(0, quando - this.relogio.agora()))
  }

  /** true = pode seguir pra próxima; false = falha de rede, parar a rodada. */
  private async enviar(op: Operacao): Promise<boolean> {
    try {
      if (op.tipo === 'foto') {
        const foto = await banco.pegar<banco.Foto>('fotos', op.fotoId!)
        // Foto apagada no aparelho antes de subir: não há o que enviar.
        if (foto) await this.servidor.enviarFoto(foto.id, foto.vistoriaId, foto.blob)
        await banco.apagar('fila', op.id)
        return true
      }
      const enviada = await banco.pegar<Vistoria>('vistorias', op.vistoriaId)
      if (enviada) await this.servidor.salvarVistoria(enviada)
      // Se a pessoa editou durante o envio, a versão no aparelho já é outra: a operação
      // fica na fila (sem contar como falha) e a rodada manda a versão nova em seguida.
      const agora = await banco.pegar<Vistoria>('vistorias', op.vistoriaId)
      if (agora && enviada && agora.versao > enviada.versao) return true
      await banco.apagar('fila', op.id)
      return true
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : String(e)
      if (e instanceof ErroRecusado) {
        await banco.gravar('fila', recusou(op, mensagem))
        return true
      }
      // Rede, 5xx ou qualquer erro inesperado: tenta de novo mais tarde.
      await banco.gravar('fila', falhou(op, mensagem, this.relogio.agora(), this.sorteio()))
      return false
    }
  }
}
