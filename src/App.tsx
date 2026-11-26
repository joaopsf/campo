import { useRota } from './lib/ganchos'
import css from './App.module.css'
import { BarraRede } from './ui/BarraRede'
import { Lista } from './ui/Lista'
import { TelaVistoria } from './ui/TelaVistoria'

export default function App() {
  const rota = useRota()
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
            <a className={css.autor} href="https://joaopaulo.omniahub.com.br" target="_blank" rel="noopener">
              projeto de João Paulo ↗
            </a>
          </div>
          <BarraRede />
        </div>
      </header>
      <main className={css.conteudo}>{rota.tela === 'vistoria' ? <TelaVistoria key={rota.id} id={rota.id} /> : <Lista />}</main>
    </>
  )
}
