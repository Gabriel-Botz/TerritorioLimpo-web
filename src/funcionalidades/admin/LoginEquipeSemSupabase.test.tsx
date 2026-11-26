import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProvedorSessao } from '../../autenticacao/ContextoSessao'
import { useSessao } from '../../autenticacao/useSessao'
import { LoginEquipe } from './LoginEquipe'

/*
 * Fase 3 — Ambiente sem Supabase configurado (sem .env.local): o login não
 * trava em carregamento e explica o que fazer ao enviar.
 */

vi.mock('../../autenticacao/supabase', () => ({
  supabaseConfigurado: false,
  clienteSupabase: null,
}))

/** Sonda do contexto: mostra estado, entra e sai sem UI de teste extra. */
function Sonda() {
  const sessao = useSessao()
  const [mensagem, setMensagem] = useState<string | null>(null)

  return (
    <>
      <p data-testid="carregando">{sessao.carregando ? 'sim' : 'nao'}</p>
      <p data-testid="configurado">{sessao.configurado ? 'sim' : 'nao'}</p>
      <button
        type="button"
        onClick={async () => setMensagem(await sessao.entrar('equipe@example.com', 'senha'))}
      >
        Entrar
      </button>
      <button
        type="button"
        onClick={async () => {
          await sessao.sair()
          setMensagem('saiu')
        }}
      >
        Sair
      </button>
      <p data-testid="mensagem">{mensagem}</p>
    </>
  )
}

function renderizarSonda() {
  return render(
    <MemoryRouter>
      <ProvedorSessao>
        <Sonda />
      </ProvedorSessao>
    </MemoryRouter>,
  )
}

function renderizarLogin() {
  return render(
    <MemoryRouter initialEntries={['/admin/login']}>
      <ProvedorSessao>
        <Routes>
          <Route path="/admin/login" element={<LoginEquipe />} />
        </Routes>
      </ProvedorSessao>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  document.documentElement.lang = 'pt-BR'
})

describe('Login sem Supabase configurado', () => {
  it('o contexto começa pronto e sinaliza que não está configurado', () => {
    renderizarSonda()

    expect(screen.getByTestId('carregando')).toHaveTextContent('nao')
    expect(screen.getByTestId('configurado')).toHaveTextContent('nao')
  })

  it('entrar devolve a mensagem de ambiente não configurado', async () => {
    const usuario = userEvent.setup()
    renderizarSonda()

    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByTestId('mensagem')).toHaveTextContent(
      'Login não configurado neste ambiente. Procure a coordenação da equipe.',
    )
  })

  it('sair não falha sem cliente', async () => {
    const usuario = userEvent.setup()
    renderizarSonda()

    await usuario.click(screen.getByRole('button', { name: 'Sair' }))

    expect(await screen.findByTestId('mensagem')).toHaveTextContent('saiu')
  })

  it('o formulário explica o ambiente ao enviar', async () => {
    const usuario = userEvent.setup()
    renderizarLogin()

    await usuario.type(screen.getByLabelText(/^E-mail/), 'equipe@example.com')
    await usuario.type(screen.getByLabelText(/^Senha/), 'senha-qualquer')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Login não configurado neste ambiente. Procure a coordenação da equipe.',
    )
  })
})
