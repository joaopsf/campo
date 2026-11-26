// Foto de celular tem 3 a 8 MB. Reduzida pra 1600px em JPEG ela cai pra uns 200 KB:
// cabe no aparelho às dezenas e sobe rápido no 4G fraco do campo.
const LADO_MAXIMO = 1600
const QUALIDADE = 0.8

export function medidasReduzidas(largura: number, altura: number, maximo = LADO_MAXIMO) {
  const escala = Math.min(1, maximo / Math.max(largura, altura))
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) }
}

export async function comprimirFoto(arquivo: Blob): Promise<Blob> {
  try {
    const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
    const { largura, altura } = medidasReduzidas(imagem.width, imagem.height)
    const tela = new OffscreenCanvas(largura, altura)
    tela.getContext('2d')!.drawImage(imagem, 0, 0, largura, altura)
    imagem.close()
    const reduzida = await tela.convertToBlob({ type: 'image/jpeg', quality: QUALIDADE })
    return reduzida.size < arquivo.size ? reduzida : arquivo
  } catch {
    // Formato que o navegador não decodifica (HEIC em alguns Android): guarda o original.
    return arquivo
  }
}
