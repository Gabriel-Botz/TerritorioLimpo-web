import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { axe } from 'vitest-axe'
import { Contexto, type ValorContextoSessao } from '../autenticacao/contexto'
import { instituicao } from '../util/instituicao'
import { LayoutAdmin } from './LayoutAdmin'

/*
 * Fase 3 — Layout do painel (§7.5): menu lateral, cabeçalho com Equipe e
 * Sair, menu móvel acessível, nota da CONDEP e saída da sessão.
 * Fase 4 — item "Exportar planilha" do menu (§7.5/§7.7).
 */

const servidor = setupServer()
const downloads: string[] = []

const sair = vi.fn()

/** Exibe o caminho atual para asserções de navegação. */
function LocalAtual() {
  const local = useLocation()
  return <p data-testid="local-atual">{local.pathname}</p>
}

function renderizar() {
  const valor: ValorContextoSessao = {
    carregando: false,
    sessao: null,
    autenticado: true,
    configurado: true,
    entrar: vi.fn(),
    sair,
  }
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <Contexto.Provider value={valor}>
        <LocalAtual />
        <Routes>
          <Route path="/admin" element={<LayoutAdmin />}>
            <Route index element={<h1>Painel da equipe</h1>} />
            <Route path="ocorrencias" element={<h1>Ocorrências</h1>} />
          </Route>
          <Route path="/admin/login" element={<h1>Acesso da equipe</h1>} />
          <Route path="/registrar" element={<h1>Registrar ponto</h1>} />
        </Routes>
      </Contexto.Provider>
    </MemoryRouter>,
  )
}

beforeAll(() => {
  servidor.listen()
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(() => 'blob:falso'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download)
  })
})

afterAll(() => {
  servidor.close()
  vi.restoreAllMocks()
})

afterEach(() => {
  servidor.resetHandlers()
})

beforeEach(() => {
  document.documentElement.lang = 'pt-BR'
  sair.mockReset()
  downloads.length = 0
  servidor.use(
    http.get('*/api/v1/admin/ocorrencias/export.csv', () =>
      new HttpResponse('numero;tipo\n12;ENTULHO', {
        headers: {
          'Content-Type': 'text/csv;charset=UTF-8',
          'Content-Disposition': 'attachment; filename="ocorrencias-2026-11-24.csv"',
        },
      }),
    ),
  )
})

describe('Layout do painel', () => {
  it('tem menu, cabeçalho com Equipe, nota da CONDEP e é acessível', async () => {
    const { container } = renderizar()

    expect(
      await screen.findByRole('heading', { name: 'Painel da equipe' }),
    ).toBeInTheDocument()

    const menu = screen.getByRole('navigation', { name: 'Menu da equipe' })
    expect(within(menu).getByRole('link', { name: /Painel/ })).toHaveAttribute('href', '/admin')
    expect(within(menu).getByRole('link', { name: /Ocorrências/ })).toHaveAttribute(
      'href',
      '/admin/ocorrencias',
    )
    expect(within(menu).getByRole('link', { name: /Novo registro/ })).toHaveAttribute(
      'href',
      '/registrar',
    )
    expect(within(screen.getByRole('banner')).getByText('Equipe')).toBeInTheDocument()
    expect(screen.getByText(instituicao.avisoEncaminhamento)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Ir para o conteúdo' }),
    ).toHaveAttribute('href', '#conteudo')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('no celular, o botão do menu abre e fecha com aria-expanded e Esc', async () => {
    const usuario = userEvent.setup()
    renderizar()

    const botaoMenu = await screen.findByRole('button', { name: 'Menu' })
    expect(botaoMenu).toHaveAttribute('aria-expanded', 'false')
    expect(botaoMenu).toHaveAttribute('aria-controls', 'menu-admin')

    await usuario.click(botaoMenu)
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'true')

    await usuario.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus()
  })

  it('Sair no cabeçalho encerra a sessão e volta ao login', async () => {
    const usuario = userEvent.setup()
    renderizar()

    const banner = await screen.findByRole('banner')
    await usuario.click(within(banner).getByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('heading', { name: 'Acesso da equipe' })).toBeInTheDocument()
    expect(sair).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/login$/)
  })

  it('Sair no menu lateral também encerra a sessão', async () => {
    const usuario = userEvent.setup()
    renderizar()

    const menu = await screen.findByRole('navigation', { name: 'Menu da equipe' })
    await usuario.click(within(menu).getByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('heading', { name: 'Acesso da equipe' })).toBeInTheDocument()
    expect(sair).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/login$/)
  })

  it('o menu leva ao novo registro', async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(await screen.findByRole('link', { name: /Novo registro/ }))

    expect(await screen.findByRole('heading', { name: 'Registrar ponto' })).toBeInTheDocument()
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/registrar$/)
  })

  it('Exportar planilha baixa o CSV com o nome do cabeçalho', async () => {
    const usuario = userEvent.setup()
    renderizar()

    const menu = await screen.findByRole('navigation', { name: 'Menu da equipe' })
    await usuario.click(within(menu).getByRole('button', { name: 'Exportar planilha' }))

    await waitFor(() => expect(downloads).toContain('ocorrencias-2026-11-24.csv'))
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:falso')
  })
})
