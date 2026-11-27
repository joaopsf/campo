// Ícones de traço que herdam a cor do texto. Ficam escondidos do leitor de tela:
// o nome do botão continua sendo o texto dele.
const desenhos = {
  mais: <path d="M12 5v14M5 12h14" />,
  foto: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  concluir: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  enviar: (
    <>
      <path d="M12 19V5" />
      <path d="M6 11l6-6 6 6" />
    </>
  ),
  recomecar: (
    <>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4v4h4" />
    </>
  ),
  voltar: <path d="M15 6l-6 6 6 6" />,
  ajuda: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01" />
    </>
  ),
}

export type NomeIcone = keyof typeof desenhos

export function Icone({ nome }: { nome: NomeIcone }) {
  return (
    <svg
      className="ico"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {desenhos[nome]}
    </svg>
  )
}
