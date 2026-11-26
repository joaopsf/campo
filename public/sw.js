// Service worker escrito à mão (sem plugin): guarda o "esqueleto" do app pra abrir sem internet.
// - Na instalação, baixa o index.html e os arquivos que ele referencia (JS/CSS com hash no nome).
// - Navegação: tenta a rede primeiro (pra pegar versão nova) e cai no cache se estiver offline.
// - Arquivos com hash: cache primeiro, porque o conteúdo nunca muda sob o mesmo nome.
const VERSAO = 'campo-v2'
const BASE = new URL('./', self.location).pathname

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(VERSAO)
      const resposta = await fetch(BASE, { cache: 'no-cache' })
      const html = await resposta.clone().text()
      const arquivos = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => new URL(m[1], self.location.origin + BASE).href).filter((u) => u.startsWith(self.location.origin))
      await cache.put(BASE, resposta)
      await cache.addAll([...new Set(arquivos)])
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) if (nome !== VERSAO) await caches.delete(nome)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (e) => {
  const pedido = e.request
  if (pedido.method !== 'GET' || !pedido.url.startsWith(self.location.origin)) return

  if (pedido.mode === 'navigate') {
    e.respondWith(
      (async () => {
        try {
          const resposta = await fetch(pedido)
          ;(await caches.open(VERSAO)).put(BASE, resposta.clone())
          return resposta
        } catch {
          return (await caches.match(BASE, { ignoreVary: true })) ?? Response.error()
        }
      })(),
    )
    return
  }

  e.respondWith(
    (async () => {
      // ignoreVary: o Vite marca os scripts com crossorigin, o servidor responde 'Vary: Origin' e o
      // cache recusaria o arquivo guardado. Como o nome tem hash, ignorar o Vary é seguro aqui.
      const guardado = await caches.match(pedido, { ignoreVary: true })
      if (guardado) return guardado
      const resposta = await fetch(pedido)
      if (resposta.ok && new URL(pedido.url).pathname.includes('/assets/')) (await caches.open(VERSAO)).put(pedido, resposta.clone())
      return resposta
    })(),
  )
})
