import css from './GuiaRapido.module.css'
import { Icone } from './Icone'

// Caixa "Teste em 1 minuto": diz pra quem chega pelo link o que o app faz e o que testar.
// Quem decide se ela aparece é o App (lembra no aparelho e reabre pelo "Como testar").
export function GuiaRapido({ aoFechar }: { aoFechar: () => void }) {
  return (
    <section className={css.guia} aria-labelledby="guia-titulo">
      <div className={css.cabeca}>
        <h2 id="guia-titulo">Teste em 1 minuto</h2>
        <button type="button" className={css.fechar} aria-label="Fechar o guia" onClick={aoFechar}>
          ×
        </button>
      </div>
      <p className={css.oque}>
        Checklist de vistoria com fotos que funciona sem internet: guarda tudo no aparelho e envia sozinho quando a conexão volta.
      </p>
      <ol>
        <li>
          Em <b>Simular</b>, ligue <b>sem internet</b>.
        </li>
        <li>
          Clique em <b>Nova vistoria</b>, escolha um modelo, responda alguns itens e adicione uma <b>Foto</b> (no computador, escolha uma
          imagem).
        </li>
        <li>
          Volte pra lista: a vistoria fica como <b>Salvo no aparelho</b> e a <b>Fila de envio</b> mostra o que está esperando.
        </li>
        <li>
          Desligue <b>sem internet</b>: a foto sobe primeiro, depois a vistoria, e o selo vira <b>Na nuvem</b>.
        </li>
      </ol>
      <p className={css.reparar}>
        <b>Repare:</b> com <b>rede instável</b> ele tenta de novo em 1s, 2s, 4s… sem duplicar nada. E se fechar a aba no meio, tudo continua
        lá quando abrir de novo.
      </p>
      <button type="button" className="botao primario" onClick={aoFechar}>
        <Icone nome="concluir" />
        Entendi
      </button>
    </section>
  )
}
