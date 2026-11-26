import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { requisitar } from '../api/http'
import { AplicativoRotas } from '../rotas/AplicativoRotas'
import { instituicao } from '../util/instituicao'
import { ProvedorSessao } from './ContextoSessao'

/*
 * Fase 3 — Fluxo de sessão (§6.2, §12.6): guarda de rota sem sessão,
 * painel com sessão e 401 sem renovação levando ao login com aviso.
 */

const authMock = vi.hoisted(() => ({
  sessao: null as { access_token: string } | null,
  ouvintes: [] as ((evento: string, sessao: unknown) => void)[],
  renovar: vi.fn(),
  sair: vi.fn(),
}))

vi.mock('./supabase', () => ({
  supabaseConfigurado: true,
  clienteSupabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: authMock.sessao } })),
      onAuthStateChange: (callback: (evento: string, sessao: unknown) => void) => {
        authMock.ouvintes.push(callback)
        return { data: { subscription: { unsubscribe: () => {} } } }
      },
      signInWithPassword: vi.fn(async () => ({ error: null })),
      refreshSession: authMock.renovar,
      signOut: authMock.sair,
    },
  },
}))

const servidor = setupServer()

beforeAll(() => {
  servidor.listen()
})

afterAll(() => {
  servidor.close()
})

afterEach(() => {
  servidor.resetHandlers()
})

beforeEach(() => {
  document.documentElement.lang = 'pt-BR'
  authMock.sessao = null
  authMock.ouvintes.length = 0
  authMock.renovar.mockReset()
  authMock.sair.mockReset()
})

/** Exibe o caminho atual para asserções de navegação. */
function LocalAtual() {
  const local = useLocation()
  return <p data-testid="local-atual">{local.pathname}</p>
}

function renderizar(entrada = '/admin') {
  return render(
    <MemoryRouter initialEntries={[entrada]}>
      <LocalAtual />
      <ProvedorSessao>
        <AplicativoRotas />
      </ProvedorSessao>
    </MemoryRouter>,
  )
}

describe('Fluxo de sessão', () => {
  it('sem sessão, /admin é redirecionado para o login', async () => {
    renderizar()

    expect(
      await screen.findByRole('heading', { name: 'Acesso da equipe' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/login$/)
  })

  it('com sessão, /admin abre o painel com o aviso da CONDEP', async () => {
    authMock.sessao = { access_token: 'token-de-teste' }
    renderizar()

    expect(
      await screen.findByRole('heading', { name: 'Painel da equipe' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin$/)
    expect(screen.getByText(instituicao.avisoEncaminhamento)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Menu da equipe' })).toBeInTheDocument()
  })

  it('401 sem renovação leva ao login com o aviso de sessão expirada', async () => {
    authMock.sessao = { access_token: 'token-de-teste' }
    authMock.renovar.mockResolvedValue({
      data: { session: null },
      error: { message: 'sessão expirada' },
    })
    // O Supabase emite SIGNED_OUT ao encerrar a sessão local.
    authMock.sair.mockImplementation(async () => {
      authMock.sessao = null
      authMock.ouvintes.forEach((callback) => callback('SIGNED_OUT', null))
    })
    servidor.use(
      http.get('*/api/v1/admin/ocorrencias', () =>
        HttpResponse.json({ title: 'Não autenticado' }, { status: 401 }),
      ),
    )
    // Rota pública: isola a navegação da ação 401 (a guarda de rota é
    // coberta no teste "sem sessão" acima).
    renderizar('/')

    await act(async () => {
      await expect(requisitar('/api/v1/admin/ocorrencias')).rejects.toMatchObject({
        status: 401,
      })
    })

    expect(
      await screen.findByRole('heading', { name: 'Acesso da equipe' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Sua sessão expirou. Entre novamente.')).toBeInTheDocument()
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/login$/)
    expect(authMock.renovar).toHaveBeenCalledTimes(1)
    expect(authMock.sair).toHaveBeenCalledTimes(1)
  })
})
