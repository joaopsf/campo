import { useEffect, useState, useSyncExternalStore } from 'react'
import { pegar, type Foto } from '../dados/banco'

export type Rota = { tela: 'lista' } | { tela: 'vistoria'; id: string }

export function lerRota(hash: string): Rota {
  const m = /^#\/vistoria\/([\w-]+)$/.exec(hash)
  return m ? { tela: 'vistoria', id: m[1]! } : { tela: 'lista' }
}

export const irPara = (caminho: string) => (location.hash = caminho)

/** Rota por hash: funciona no GitHub Pages sem configurar o servidor pra SPA. */
export function useRota(): Rota {
  const hash = useSyncExternalStore(
    (fn) => {
      addEventListener('hashchange', fn)
      return () => removeEventListener('hashchange', fn)
    },
    () => location.hash,
  )
  return lerRota(hash)
}

/** Data atual que se atualiza sozinha (pra "tenta de novo em 3s"). */
export function useAgora(intervalo = 1000) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), intervalo)
    return () => clearInterval(t)
  }, [intervalo])
  return agora
}

/** Lê a foto do IndexedDB e devolve uma URL temporária, liberada quando o componente sai. */
export function useFotoUrl(id: string) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let criada: string | null = null
    let ativo = true
    void pegar<Foto>('fotos', id).then((foto) => {
      if (!ativo || !foto) return
      criada = URL.createObjectURL(foto.blob)
      setUrl(criada)
    })
    return () => {
      ativo = false
      if (criada) URL.revokeObjectURL(criada)
    }
  }, [id])
  return url
}
