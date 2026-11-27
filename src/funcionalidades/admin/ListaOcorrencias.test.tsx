import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { http, HttpResponse, type DefaultBodyType } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { Contexto, type ValorContextoSessao } from '../../autenticacao/contexto'
import { ListaOcorrencias } from './ListaOcorrencias'

/*
 * Fase 4 — Lista (§7.7, §12.6, §12.7): filtros espelhados na URL com os
 * parâmetros do contrato, tabela/cartões por largura, paginação, exportação
 * CSV com nome do cabeçalho, estados vazio/erro/403 e acessibilidade.
 */

const servidor = setupServer()

/** Baixas capturadas pelo clique no âncora criado por util/download.ts. */
const downloads: string[] = []
let consultas: URLSearchParams[] = []
let consultasExport: URLSearchParams[] = []
let comportamentoLista: () => HttpResponse<DefaultBodyType>
let comportamentoExport: () => HttpResponse<DefaultBodyType> | Promise<HttpResponse<DefaultBodyType>>

function itemDto(parcial: Record<string, unknown>) {
  return {
    id: 'aaaaaaaa-0000-4000-8000-000000000001',
    number: 12,
    createdAt: '2026-11-24T13:05:00.000Z',
    type: 'ENTULHO',
    estimatedVolume: 'MEDIO',
    collectionAcesso: 'NORMAL',
    drenagemRisk: 'NAO',
    status: 'EM_ANALISE',
    prioridade: 'ALTA',
    prioridadeSetManually: false,
    addressText: 'Rua das Flores, 12',
    referenciaPoint: 'Próximo à praça',
    hasCoordinates: true,
    fotoCount: 2,
    ...parcial,
  }
}

const itemComEndereco = itemDto({})
const itemSemEndereco = itemDto({
  id: 'aaaaaaaa-0000-4000-8000-000000000002',
  number: 13,
  type: 'LIXO_COMUM',
  status: 'RECEBIDA',
  prioridade: 'BAIXA',
  addressText: null,
  referenciaPoint: null,
  hasCoordinates: false,
  fotoCount: 0,
})

function paginaDe(content: unknown[], extra: Record<string, unknown> = {}) {
  return { content, page: 0, size: 20, totalElements: content.length, totalPages: 1, ...extra }
}

function csvComNome() {
  return new HttpResponse('numero;tipo\n12;ENTULHO', {
    headers: {
      'Content-Type': 'text/csv;charset=UTF-8',
      'Content-Disposition': 'attachment; filename="ocorrencias-2026-11-24.csv"',
    },
  })
}

/** Exibe caminho e consulta para asserções de URL. */
function LocalAtual() {
  const local = useLocation()
  return (
    <p data-testid="local-atual">
      {local.pathname}
      {local.search}
    </p>
  )
}

function renderizar(entrada = '/admin/ocorrencias') {
  const valor: ValorContextoSessao = {
    carregando: false,
    sessao: null,
    autenticado: true,
    configurado: true,
    entrar: vi.fn(),
    sair: vi.fn(),
  }
  return render(
    <MemoryRouter initialEntries={[entrada]}>
      <Contexto.Provider value={valor}>
        <LocalAtual />
        <ListaOcorrencias />
      </Contexto.Provider>
    </MemoryRouter>,
  )
}

/** Simula tela larga (≥ 48 rem) para a visão de tabela. */
function usarTelaLarga() {
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    matches: consulta.includes('48rem'),
    media: consulta,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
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
  vi.unstubAllGlobals()
})

beforeEach(() => {
  document.documentElement.lang = 'pt-BR'
  vi.clearAllMocks()
  downloads.length = 0
  consultas = []
  consultasExport = []
  comportamentoLista = () => HttpResponse.json(paginaDe([itemComEndereco, itemSemEndereco]))
  comportamentoExport = () => csvComNome()
  servidor.use(
    http.get('*/api/v1/admin/ocorrencias', ({ request }) => {
      consultas.push(new URL(request.url).searchParams)
      return comportamentoLista()
    }),
    http.get('*/api/v1/admin/ocorrencias/export.csv', ({ request }) => {
      consultasExport.push(new URL(request.url).searchParams)
      return comportamentoExport()
    }),
  )
})

describe('Lista de ocorrências', () => {
  it('mostra cartões por padrão, com o total anunciado, e é acessível', async () => {
    const { container } = renderizar()

    expect(await screen.findByRole('heading', { name: 'Ocorrências' })).toBeInTheDocument()
    expect(await screen.findByText('TL-000012')).toBeInTheDocument()
    expect(screen.getByText('Rua das Flores, 12 — Próximo à praça')).toBeInTheDocument()
    expect(screen.getByText('Localização por GPS')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('2 registros encontrados.')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('em tela larga, mostra a tabela com caption, cabeçalhos e âncora acessível', async () => {
    usarTelaLarga()
    const { container } = renderizar()

    const tabela = await screen.findByRole('table', { name: 'Registros da equipe' })
    const colunas = within(tabela).getAllByRole('columnheader')
    expect(colunas.map((coluna) => coluna.textContent)).toEqual([
      'Nº do registro',
      'Data',
      'Local',
      'Tipo',
      'Situação',
      'Prioridade',
      'Ações',
    ])
    expect(colunas[0]).toHaveAttribute('scope', 'col')
    expect(within(tabela).getByRole('cell', { name: 'TL-000012' })).toBeInTheDocument()
    expect(within(tabela).getByRole('cell', { name: /Rua das Flores/ })).toBeInTheDocument()
    expect(within(tabela).getByRole('cell', { name: 'Localização por GPS' })).toBeInTheDocument()
    expect(within(tabela).getByRole('cell', { name: 'Em análise' })).toBeInTheDocument()
    expect(
      within(tabela).getByRole('link', { name: 'Ver detalhes do registro TL-000013' }),
    ).toHaveAttribute('href', '/admin/ocorrencias/aaaaaaaa-0000-4000-8000-000000000002')
    // Uma única visão na árvore: os cartões saem do DOM.
    expect(screen.queryAllByRole('list')).toHaveLength(0)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('espelha os filtros da URL e busca com os parâmetros do contrato', async () => {
    comportamentoLista = () =>
      HttpResponse.json(paginaDe([itemComEndereco], { totalElements: 45, totalPages: 3 }))
    renderizar(
      '/admin/ocorrencias?situacao=EM_ANALISE&tipo=ENTULHO&prioridade=ALTA&coordenadas=com&de=2026-11-01&ate=2026-11-30&busca=escola&pagina=3',
    )
    await screen.findByText('TL-000012')

    // Formulário espelha a URL.
    expect(screen.getByLabelText('Situação')).toHaveValue('EM_ANALISE')
    expect(screen.getByLabelText('Tipo de resíduo')).toHaveValue('ENTULHO')
    expect(screen.getByLabelText('Prioridade')).toHaveValue('ALTA')
    expect(screen.getByRole('radio', { name: 'Com' })).toBeChecked()
    expect(screen.getByLabelText('Data inicial')).toHaveValue('2026-11-01')
    expect(screen.getByLabelText('Data final')).toHaveValue('2026-11-30')
    expect(screen.getByLabelText('Busca')).toHaveValue('escola')
    expect(screen.getByTestId('local-atual')).toHaveTextContent('situacao=EM_ANALISE')
    expect(screen.getByText('Página 3 de 3')).toBeInTheDocument()

    // Busca nos nomes do contrato (API-FRONT §7.4), com página 0-based.
    const busca = consultas[0]
    expect(busca.get('status')).toBe('EM_ANALISE')
    expect(busca.get('type')).toBe('ENTULHO')
    expect(busca.get('prioridade')).toBe('ALTA')
    expect(busca.get('hasCoordinates')).toBe('true')
    expect(busca.get('from')).toBe('2026-11-01')
    expect(busca.get('to')).toBe('2026-11-30')
    expect(busca.get('q')).toBe('escola')
    expect(busca.get('page')).toBe('2')
    expect(busca.get('size')).toBe('20')
  })

  it('Filtrar grava os filtros na URL em português e refaz a busca', async () => {
    const usuario = userEvent.setup()
    renderizar()
    await screen.findByText('TL-000012')

    await usuario.selectOptions(screen.getByLabelText('Situação'), 'RESOLVIDA')
    await usuario.selectOptions(screen.getByLabelText('Tipo de resíduo'), 'VOLUMOSO')
    await usuario.click(screen.getByRole('radio', { name: 'Sem' }))
    await usuario.type(screen.getByLabelText('Busca'), 'praça')
    await usuario.click(screen.getByRole('button', { name: 'Filtrar' }))

    await waitFor(() => expect(consultas).toHaveLength(2))
    expect(screen.getByTestId('local-atual')).toHaveTextContent('situacao=RESOLVIDA')
    expect(screen.getByTestId('local-atual')).toHaveTextContent('tipo=VOLUMOSO')
    expect(screen.getByTestId('local-atual')).toHaveTextContent('coordenadas=sem')

    const ultima = consultas[consultas.length - 1]
    expect(ultima.get('status')).toBe('RESOLVIDA')
    expect(ultima.get('type')).toBe('VOLUMOSO')
    expect(ultima.get('hasCoordinates')).toBe('false')
    expect(ultima.get('q')).toBe('praça')
    // Filtrar volta para a primeira página.
    expect(ultima.get('page')).toBe('0')
  })

  it('paginação usa a URL e anuncia a página atual', async () => {
    const usuario = userEvent.setup()
    comportamentoLista = () =>
      HttpResponse.json(paginaDe([itemComEndereco], { totalElements: 45, totalPages: 3 }))
    renderizar()
    await screen.findByText('TL-000012')

    expect(screen.getByText('Página 1 de 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled()

    await usuario.click(screen.getByRole('button', { name: 'Próxima' }))

    await waitFor(() => expect(consultas[consultas.length - 1].get('page')).toBe('1'))
    expect(screen.getByTestId('local-atual')).toHaveTextContent('pagina=2')
    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeEnabled()
  })

  it('abre direto na página indicada na URL (pagina=2 busca page=1)', async () => {
    comportamentoLista = () =>
      HttpResponse.json(paginaDe([itemComEndereco], { page: 1, totalElements: 45, totalPages: 3 }))
    renderizar('/admin/ocorrencias?pagina=2')
    await screen.findByText('TL-000012')

    expect(consultas[0].get('page')).toBe('1')
    expect(screen.getByText('Página 2 de 3')).toBeInTheDocument()
  })

  it('Limpar filtros esvazia a URL e o formulário', async () => {
    const usuario = userEvent.setup()
    renderizar('/admin/ocorrencias?situacao=RESOLVIDA&busca=escola')
    await screen.findByText('TL-000012')
    expect(screen.getByLabelText('Situação')).toHaveValue('RESOLVIDA')
    expect(screen.getByLabelText('Busca')).toHaveValue('escola')

    await usuario.click(screen.getByRole('button', { name: 'Limpar filtros' }))

    await waitFor(() => expect(consultas).toHaveLength(2))
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/ocorrencias$/)
    expect(screen.getByLabelText('Situação')).toHaveValue('')
    expect(screen.getByLabelText('Busca')).toHaveValue('')
    expect(consultas[consultas.length - 1].has('status')).toBe(false)
    expect(consultas[consultas.length - 1].has('q')).toBe(false)
  })

  it('período inválido mostra o erro em "Data final" e não busca', async () => {
    const usuario = userEvent.setup()
    renderizar()
    await screen.findByText('TL-000012')
    expect(consultas).toHaveLength(1)

    fireEvent.change(screen.getByLabelText('Data inicial'), { target: { value: '2026-11-30' } })
    fireEvent.change(screen.getByLabelText('Data final'), { target: { value: '2026-11-01' } })
    await usuario.click(screen.getByRole('button', { name: 'Filtrar' }))

    expect(
      await screen.findByText('A data final deve ser igual ou posterior à data inicial.'),
    ).toBeInTheDocument()
    expect(consultas).toHaveLength(1)
    expect(screen.getByTestId('local-atual')).toHaveTextContent(/^\/admin\/ocorrencias$/)
  })

  it('exporta o CSV com o nome do cabeçalho e sem a página', async () => {
    const usuario = userEvent.setup()
    renderizar('/admin/ocorrencias?situacao=EM_ANALISE&pagina=2')
    await screen.findByText('TL-000012')

    await usuario.click(screen.getByRole('button', { name: 'Exportar CSV (filtros atuais)' }))

    await waitFor(() => expect(downloads).toContain('ocorrencias-2026-11-24.csv'))
    expect(consultasExport).toHaveLength(1)
    expect(consultasExport[0].get('status')).toBe('EM_ANALISE')
    expect(consultasExport[0].has('page')).toBe(false)
    expect(consultasExport[0].has('size')).toBe(false)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:falso')
  })

  it('exporta com fallback ocorrencias.csv quando não há cabeçalho', async () => {
    const usuario = userEvent.setup()
    comportamentoExport = () => new HttpResponse('a;b', { headers: { 'Content-Type': 'text/csv' } })
    renderizar()
    await screen.findByText('TL-000012')

    await usuario.click(screen.getByRole('button', { name: 'Exportar CSV (filtros atuais)' }))

    await waitFor(() => expect(downloads).toContain('ocorrencias.csv'))
  })

  it('exporta com erro mostra o aviso e não baixa nada', async () => {
    const usuario = userEvent.setup()
    comportamentoExport = () => HttpResponse.json({ title: 'Erro' }, { status: 500 })
    renderizar()
    await screen.findByText('TL-000012')

    await usuario.click(screen.getByRole('button', { name: 'Exportar CSV (filtros atuais)' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível concluir a requisição (500).',
    )
    expect(downloads).toHaveLength(0)
  })

  it('exporta mostra "Gerando planilha…" enquanto espera a resposta', async () => {
    const usuario = userEvent.setup()
    let liberar: (() => void) | null = null
    comportamentoExport = () =>
      new Promise<HttpResponse<DefaultBodyType>>((resolver) => {
        liberar = () => resolver(csvComNome())
      })
    renderizar()
    await screen.findByText('TL-000012')

    await usuario.click(screen.getByRole('button', { name: 'Exportar CSV (filtros atuais)' }))

    const botao = await screen.findByRole('button', { name: 'Gerando planilha…' })
    expect(botao).toHaveAttribute('aria-busy', 'true')
    expect(botao).toBeDisabled()

    await act(async () => {
      liberar?.()
    })

    await waitFor(() => expect(downloads).toContain('ocorrencias-2026-11-24.csv'))
  })

  it('sem resultados anuncia o estado vazio', async () => {
    comportamentoLista = () => HttpResponse.json(paginaDe([]))
    renderizar()

    expect(await screen.findByText('Nenhum registro encontrado.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('list')).toHaveLength(0)
  })

  it('erro na lista mostra a mensagem e "Tentar de novo" recarrega', async () => {
    const usuario = userEvent.setup()
    let tentativas = 0
    comportamentoLista = () => {
      tentativas += 1
      return tentativas === 1
        ? HttpResponse.json({ title: 'Erro interno' }, { status: 500 })
        : HttpResponse.json(paginaDe([itemComEndereco, itemSemEndereco]))
    }
    renderizar()

    expect(
      await screen.findByText('Não foi possível concluir a requisição (500).'),
    ).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('TL-000012')).toBeInTheDocument()
    expect(tentativas).toBe(2)
  })

  it('403 mostra o aviso de permissão sem redirecionar nem buscar de novo', async () => {
    comportamentoLista = () =>
      HttpResponse.json({ detail: 'Sem papel ADMIN' }, { status: 403 })
    renderizar()

    expect(await screen.findByText('Sem papel ADMIN')).toBeInTheDocument()
    expect(
      screen.getByText('Seu usuário não tem permissão de administrador'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Acesso da equipe' })).not.toBeInTheDocument()
  })
})
