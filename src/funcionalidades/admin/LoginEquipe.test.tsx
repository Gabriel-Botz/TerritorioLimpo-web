import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { ProvedorSessao } from '../../autenticacao/ContextoSessao'
import { LayoutPublico } from '../publico/LayoutPublico'
import { LoginEquipe } from './LoginEquipe'
import { PainelEquipe } from './PainelEquipe'

/*
 * Fase 3 — Login da equipe (§7.4): estrutura e acessibilidade, mostrar e
 * ocultar senha, colar permitido, credenciais incorretas, sucesso,
 * sessão existente e aviso de sessão expirada.
 */

const authMock = vi.hoisted(() => ({
  sessao: null as { access_token: string } | null,
  ouvintes: [] as ((evento: string, sessao: unknown) => void)[],
  entrar: vi.fn(),
  sair: vi.fn(),
}))

vi.mock('../../autenticacao/supabase', () => ({
  supabaseConfigurado: true,
  clienteSupabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: authMock.sessao } })),
      onAuthStateChange: (callback: (evento: string, sessao: unknown) => void) => {
        authMock.ouvintes.push(callback)
        return { data: { subscription: { unsubscribe: () => {} } } }
      },
      signInWithPassword: authMock.entrar,
      signOut: authMock.sair,
    },
  },
}))

function renderizar(estado: Record<string, unknown> | null = null) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/admin/login', state: estado }]}>
      <ProvedorSessao>
        <Routes>
          <Route element={<LayoutPublico />}>
            <Route path="/admin/login" element={<LoginEquipe />} />
          </Route>
          <Route path="/admin" element={<PainelEquipe />} />
        </Routes>
      </ProvedorSessao>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  document.documentElement.lang = 'pt-BR'
  authMock.sessao = null
  authMock.ouvintes.length = 0
  authMock.entrar.mockReset()
  authMock.sair.mockReset()
})

describe('Login da equipe', () => {
  it('apresenta h1, autocompletar, frase de apoio e é acessível', async () => {
    const { container } = renderizar()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Acesso da equipe' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^E-mail/)).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByLabelText(/^Senha/)).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(
      screen.getByText('Problemas de acesso? Procure a coordenação da equipe.'),
    ).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('alterna a visibilidade da senha com aria-pressed', async () => {
    const usuario = userEvent.setup()
    renderizar()

    const senha = await screen.findByLabelText(/^Senha/)
    const alternar = screen.getByRole('button', { name: 'Mostrar senha' })
    expect(senha).toHaveAttribute('type', 'password')
    expect(alternar).toHaveAttribute('aria-pressed', 'false')

    await usuario.click(alternar)

    expect(senha).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Ocultar senha' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await usuario.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(senha).toHaveAttribute('type', 'password')
  })

  it('permite colar no campo de senha', async () => {
    renderizar()

    const senha = await screen.findByLabelText(/^Senha/)
    // Nenhum manipulador cancela o evento de colar (§7.4: colar permitido).
    expect(fireEvent.paste(senha)).toBe(true)
  })

  it('mostra erro em texto quando as credenciais estão erradas', async () => {
    const usuario = userEvent.setup()
    authMock.entrar.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    renderizar()

    await usuario.type(await screen.findByLabelText(/^E-mail/), 'equipe@example.com')
    await usuario.type(screen.getByLabelText(/^Senha/), 'senha-errada')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    expect(screen.getByRole('heading', { name: 'Acesso da equipe' })).toBeInTheDocument()
    expect(authMock.entrar).toHaveBeenCalledWith({
      email: 'equipe@example.com',
      password: 'senha-errada',
    })
  })

  it('com credenciais corretas, entra e vai para o painel', async () => {
    const usuario = userEvent.setup()
    authMock.entrar.mockImplementation(async () => {
      const sessao = { access_token: 'token-de-teste' }
      authMock.sessao = sessao
      authMock.ouvintes.forEach((callback) => callback('SIGNED_IN', sessao))
      return { error: null }
    })
    renderizar()

    await usuario.type(await screen.findByLabelText(/^E-mail/), 'equipe@example.com')
    await usuario.type(screen.getByLabelText(/^Senha/), 'senha-certa')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Painel da equipe' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Acesso da equipe' })).not.toBeInTheDocument()
  })

  it('com sessão existente, redireciona para o painel', async () => {
    authMock.sessao = { access_token: 'token-de-teste' }
    renderizar()

    expect(await screen.findByRole('heading', { name: 'Painel da equipe' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Acesso da equipe' })).not.toBeInTheDocument()
  })

  it('exibe o aviso de sessão expirada recebido na navegação', async () => {
    renderizar({ aviso: 'Sua sessão expirou. Entre novamente.' })

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Sua sessão expirou. Entre novamente.',
    )
  })
})
