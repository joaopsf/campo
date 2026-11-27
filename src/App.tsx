import { useState } from 'react'
import { useRota } from './lib/ganchos'
import css from './App.module.css'
import { BarraRede } from './ui/BarraRede'
import { GuiaRapido } from './ui/GuiaRapido'
import { Icone } from './ui/Icone'
import { Lista } from './ui/Lista'
import { TelaVistoria } from './ui/TelaVistoria'

// O guia aparece na primeira visita; depois de fechado, só volta pelo botão "Como testar".
const CHAVE_GUIA = 'campo:guia-fechado'

export default function App() {
  const rota = useRota()
  const [guiaAberto, setGuiaAberto] = useState(() => localStorage.getItem(CHAVE_GUIA) !== '1')

  function mostrarGuia(aberto: boolean) {
    localStorage.setItem(CHAVE_GUIA, aberto ? '0' : '1')
    setGuiaAberto(aberto)
  }

  return (
    <>
      <header className={css.topo}>
        <div className={css.conteudo}>
          <div className={css.marca}>
            <a href="#/" className={css.logo}>
              <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="28" height="28" />
              Campo
            </a>
            <span className={css.descricao}>vistoria que funciona sem internet</span>
            {!guiaAberto && (
              <button type="button" className={css.comoTestar} onClick={() => mostrarGuia(true)}>
                <Icone nome="ajuda" />
                Como testar
              </button>
            )}
            <a className={css.autor} href="https://joaopaulo.omniahub.com.br" target="_blank" rel="noopener">
              projeto de João Paulo ↗
            </a>
          </div>
          <BarraRede />
        </div>
      </header>
      <main className={css.conteudo}>
        {guiaAberto && <GuiaRapido aoFechar={() => mostrarGuia(false)} />}
        {rota.tela === 'vistoria' ? <TelaVistoria key={rota.id} id={rota.id} /> : <Lista />}
      </main>
    </>
  )
}
