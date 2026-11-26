import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { Contexto, type ValorContextoSessao } from '../autenticacao/contexto'
import { AvisoPermissao } from './AvisoPermissao'
import { LayoutAdmin } from './LayoutAdmin'

/*
 * Fase 3 — 403 (§6.2.5): mensagem de permissão com Sair, sem redirecionar
 * para o login (a senha está certa).
 */

const sair = vi.fn()

/** Exibe o caminho atual para asserções de navegação. */
function LocalAtual() {
  const local = useLocation()
  return <p data-testid="local-atual">{local.pathname}</p>
}

function renderizar(detalhe?: string) {
  const valor: ValorContextoSessao = {
    carregando: false,
    sessao: null,
    autenticado: true,
    configurado: true,
    entrar: vi.fn(),
    sair,
  }
  return render(
    <MemoryRouter initialEntries={['/admin/ocorrencias']}>
      <Contexto.Provider value={valor}>
        <LocalAtual />
        <Routes>
          <Route path="/admin" element={<LayoutAdmin />}>
            <Route
              path="ocorrencias"
              element={
                <>
                  <h1>Ocorrências</h1>
                  <AvisoPermissao detalhe={detalhe} />
                </>
              }
            />
          </Route>
          <Route path="/admin/login" element={<h1>Acesso da equipe</h1>} />
        </Routes>
      </Contexto.Provider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  document.documentElement.lang = 'pt-BR'
  sair.mockReset()
})

describe('Aviso de permissão (403)', () => {
  it('mostra o título, o detalhe da API e o botão Sair, sem violações', async () => {
    const { container } = renderizar('O usuário não tem o papel ADMIN.')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Seu usuário não tem permissão de administrador',
    )
    expect(screen.getByText('O usuário não tem o papel ADMIN.')).toBeInTheDocument()
    expect(
      within(screen.getByRole('alert')).getByRole('button', { name: 'Sair' }),
    ).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('sem detalhe da API, usa o texto padrão', () => {
    renderizar()

    expect(
      screen.getByText('Seu usuário não tem permissão para acessar este recurso.'),
    ).toBeInTheDocument()
  })

  it('não redireciona sozinho para o login', () => {
    renderizar('O usuário não tem o papel ADMIN.')

    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/ocorrencias$/)
    expect(screen.queryByRole('heading', { name: 'Acesso da equipe' })).not.toBeInTheDocument()
  })

  it('ao Sair, encerra a sessão e volta para o login', async () => {
    const usuario = userEvent.setup()
    renderizar('O usuário não tem o papel ADMIN.')

    const aviso = screen.getByRole('alert')
    await usuario.click(within(aviso).getByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('heading', { name: 'Acesso da equipe' })).toBeInTheDocument()
    expect(sair).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/login$/)
  })
})
