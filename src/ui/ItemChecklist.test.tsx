import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Item } from '../dominio/vistoria'
import { ItemChecklist } from './ItemChecklist'

const base: Item = { id: 'i1', texto: 'Extintores no lugar', resposta: null, observacao: '', fotos: [] }

/** Monta o item com estado de verdade, como a tela faz. */
function ItemComEstado({ inicial = base, travado = false, onFoto = vi.fn<(arquivo: File) => Promise<void>>(async () => {}) }) {
  const [item, setItem] = useState(inicial)
  return (
    <ul>
      <ItemChecklist
        item={item}
        numero={3}
        travado={travado}
        onResponder={(m) => setItem((i) => ({ ...i, ...m }))}
        onFoto={onFoto}
        onRemoverFoto={() => {}}
      />
    </ul>
  )
}

describe('ItemChecklist', () => {
  it('as respostas são um grupo de rádio acessível pelo nome do item', async () => {
    render(<ItemComEstado />)
    const grupo = screen.getByRole('group', { name: /Extintores no lugar/ })
    expect(grupo).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'OK' }))
    expect(screen.getByRole('radio', { name: 'OK' })).toBeChecked()
  })

  it('marcar problema abre o campo de observação', async () => {
    render(<ItemComEstado />)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Problema' }))
    const obs = screen.getByRole('textbox', { name: /Observação sobre/ })
    await userEvent.type(obs, 'vencido')
    expect(obs).toHaveValue('vencido')
  })

  it('setas do teclado trocam a resposta', async () => {
    render(<ItemComEstado />)
    await userEvent.click(screen.getByRole('radio', { name: 'OK' }))
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Problema' })).toBeChecked()
  })

  it('entrega as fotos escolhidas, uma por vez', async () => {
    const onFoto = vi.fn<(arquivo: File) => Promise<void>>(async () => {})
    render(<ItemComEstado onFoto={onFoto} />)
    const a = new File(['a'], 'a.jpg', { type: 'image/jpeg' })
    const b = new File(['b'], 'b.jpg', { type: 'image/jpeg' })
    await userEvent.upload(screen.getByLabelText(/Foto/), [a, b])
    expect(onFoto).toHaveBeenCalledTimes(2)
    expect(onFoto).toHaveBeenNthCalledWith(1, a)
  })

  it('travado: nada pode ser alterado e não oferece foto', () => {
    render(<ItemComEstado travado inicial={{ ...base, resposta: 'ok' }} />)
    for (const r of screen.getAllByRole('radio')) expect(r).toBeDisabled()
    expect(screen.queryByLabelText(/Foto/)).not.toBeInTheDocument()
  })
})
