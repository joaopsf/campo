# Campo

Checklist de vistoria com fotos que **funciona sem internet**. Feito em **React 19 + TypeScript**, com IndexedDB, fila de envio com backoff e service worker escrito à mão.

**[Ver funcionando](https://joaopsf.github.io/campo/)** · tem chaves pra simular “sem internet” e “rede instável” e ver a fila trabalhando.

## O problema

Técnico de manutenção, vistoriador, fiscal de obra: quem trabalha em campo passa o dia em subsolo, elevador, obra e estrada. App que depende de conexão perde o que a pessoa digitou, trava no envio da foto ou duplica registro quando a rede volta no meio do envio.

O Campo trata a rede como algo que pode faltar a qualquer momento.

## O que dá pra fazer

- Criar uma vistoria a partir de um modelo (loja, ar-condicionado, entrega de obra).
- Responder cada item com OK, Problema ou Não se aplica. Problema pede descrição ou foto.
- Tirar foto pela câmera do celular. A foto é reduzida no aparelho (uma foto de celular de 3 a 8 MB cai pra algumas centenas de KB).
- Concluir só quando não falta nada. Depois de concluída, a vistoria fica só pra leitura.
- Ver o selo de cada vistoria: salvo no aparelho, tentando de novo em 4s, na nuvem, recusada.
- Acompanhar a fila de envio e o que a nuvem já recebeu.
- Instalar como app (PWA) e abrir sem internet.

## Decisões técnicas

**O aparelho é a fonte da verdade.**
Toda ação grava primeiro no IndexedDB e só depois entra na fila de envio. A tela reage na hora; a rede é um detalhe que vem depois.

**Fila de envio (outbox) com regras de verdade** ([`sync/fila.ts`](src/sync/fila.ts), funções puras):
- Dez edições offline viram **um** envio: o “salvar” lê a versão mais nova na hora de enviar.
- A foto sobe **antes** da vistoria que aponta pra ela, então a nuvem nunca referencia foto que não tem.
- Backoff exponencial com jitter (1s, 2s, 4s… até 30s, com sorteio de 50% a 100%), pra que muitos aparelhos voltando da queda ao mesmo tempo não batam juntos no servidor.
- Erro passageiro (rede, 503) tenta de novo. Recusa definitiva (422, 413) para de tentar e aparece pra pessoa.

**Casos de borda que costumam virar bug em produção:**
- *Edição durante o envio.* Se a versão 5 está subindo e a pessoa edita, a 6 não pode se perder: a operação só sai da fila se a versão enviada ainda for a do aparelho.
- *Despertador em loop.* Um “salvar” vencido mas esperando foto em backoff faria o agendador disparar em 0 ms sem parar. O cálculo do próximo despertar ignora operação bloqueada.
- *Duas escritas na fila ao mesmo tempo.* A fila é lida e regravada na mesma transação do IndexedDB.

**Servidor idempotente e à prova de ordem.**
O app roda no GitHub Pages, sem back-end, então a “nuvem” é simulada ([`sync/servidor.ts`](src/sync/servidor.ts)), mas com o contrato de uma API real: latência, queda, falha aleatória, recusa. Reenviar a mesma foto não duplica (o id é a chave de idempotência), e versão mais velha que a guardada é ignorada.

**Regras de negócio sem React.**
Criar, responder, calcular progresso, listar pendências e concluir são funções puras em [`dominio/vistoria.ts`](src/dominio/vistoria.ts). A tela só chama.

**Estado com `useSyncExternalStore`, sem biblioteca.**
Um estado único ([`estado/loja.ts`](src/estado/loja.ts)) que o React assina. Pro tamanho do app, Redux ou Zustand seriam dependência sem ganho.

**Service worker escrito à mão** ([`public/sw.js`](public/sw.js)), em vez de plugin.
Na instalação ele lê o `index.html`, descobre os arquivos com hash e guarda tudo. Navegação tenta a rede primeiro e cai no cache; arquivo com hash vem do cache. O plugin de PWA trazia dois alertas de segurança (moderados, de ferramenta de build); tirar ele zerou o `npm audit`.
Um detalhe que só apareceu testando com o servidor desligado: o Vite marca os scripts com `crossorigin`, o servidor responde `Vary: Origin` e o cache recusava o arquivo guardado. Resolvido com `ignoreVary`.

**Acessibilidade.**
Respostas são rádios nativos agrupados num `fieldset` com o texto do item como `legend` (setas do teclado trocam a resposta). Estado da rede num `output`, progresso num `progress`, botões com pelo menos 44px pra dedo e foco visível.

## Estrutura

```
src/
  dominio/vistoria.ts     regras da vistoria (puras)
  dados/banco.ts          IndexedDB: vistorias, fotos e fila
  sync/
    fila.ts               regras da fila: juntar, ordenar, backoff (puras)
    servidor.ts           API simulada: latência, queda, recusa, idempotência
    sincronizador.ts      esvazia a fila quando dá
  estado/loja.ts          estado único + ações, lido com useSyncExternalStore
  lib/
    imagem.ts             reduz a foto no aparelho
    ganchos.ts            rota por hash, relógio, URL de foto
  ui/                     componentes (CSS Modules)
public/sw.js              service worker
```

## Como rodar

```bash
npm install
npm run dev        # desenvolvimento (sem service worker)
npm test           # testes
npm run typecheck  # tipos
npm run lint       # oxlint, falha com qualquer aviso
npm run build && npm run preview   # produção, com service worker
```

Node 24 ou mais novo.

## Testes

Vitest + Testing Library, com IndexedDB simulado (`fake-indexeddb`):

- **domínio**: versão sobe a cada mudança, concluída trava, pendências em português, problema exige descrição ou foto.
- **fila**: junta salvamentos, não duplica foto, reabre recusa, backoff com teto e jitter, foto antes da vistoria, despertador sem loop.
- **sincronizador** (relógio controlado, sem `sleep`): envia com internet; sem internet guarda e tenta de novo em 1s, 2s…; “tentar agora” fura o backoff; dez edições viram um envio com a versão final; recusa para de tentar; foto antes da vistoria; edição no meio do envio não se perde.
- **componente**: rádio acessível pelo nome do item, problema abre observação, setas trocam resposta, fotos entregues uma a uma, travado não deixa mudar.

O CI (GitHub Actions) roda lint, tipos, testes e build a cada push e publica no GitHub Pages quando passa na `main`.

## O que muda num produto real

- API de verdade com autenticação, e upload de foto direto pro storage (URL assinada).
- Background Sync pra enviar mesmo com o app fechado, onde o navegador suporta.
- Conflito entre duas pessoas editando a mesma vistoria (hoje é um dono por vistoria).
- Criptografia dos dados no aparelho, se a vistoria tiver informação sensível.

## Autor

João Paulo da Silva Ferreira · [joaopaulo.omniahub.com.br](https://joaopaulo.omniahub.com.br) · [LinkedIn](https://www.linkedin.com/in/jo%C3%A3o-paulo-da-silva-ferreira-682aa423/)

Licença MIT.
