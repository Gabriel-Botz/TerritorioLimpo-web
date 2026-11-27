import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { Contexto, type ValorContextoSessao } from '../../autenticacao/contexto'
import { PainelEquipe } from './PainelEquipe'

/*
 * Fase 4 — Painel (§7.6, §12.6, §12.7): quatro cartões, outros indicadores,
 * últimas ocorrências, estados vazio/erro/403 e acessibilidade.
 */

const servidor = setupServer()

const indicadoresDto = {
  totalOcorrencias: 137,
  received: 14,
  inAnalysis: 24,
  pendingAnalysis: 5,
  forwardedOrAwaiting: 31,
  forwarded: 13,
  awaitingService: 18,
  resolved: 40,
  unresolved: 7,
  highPrioridadePending: 3,
  totalEncaminhamentos: 25,
  encaminhamentosWithProtocol: 20,
  ocorrenciasWithEncaminhamento: 15,
}

function itemDto(indice: number) {
  return {
    id: `aaaaaaaa-0000-4000-8000-00000000000${indice}`,
    number: 11 + indice,
    createdAt: '2026-11-24T13:05:00.000Z',
    type: 'ENTULHO',
    estimatedVolume: 'MEDIO',
    collectionAcesso: 'NORMAL',
    drenagemRisk: 'NAO',
    status: 'RECEBIDA',
    prioridade: 'MEDIA',
    prioridadeSetManually: false,
    addressText: 'Rua das Flores, 12',
    referenciaPoint: 'Próximo à praça',
    hasCoordinates: true,
    fotoCount: 1,
  }
}

function paginaDe(content: unknown[]) {
  return { content, page: 0, size: 5, totalElements: content.length, totalPages: 1 }
}

/** Indicadores + lista por padrão; cada teste pode sobrescrever com servidor.use. */
function usarPadrao() {
  servidor.use(
    http.get('*/api/v1/admin/indicadores', () => HttpResponse.json(indicadoresDto)),
    http.get('*/api/v1/admin/ocorrencias', () =>
      HttpResponse.json(paginaDe([1, 2, 3, 4, 5].map(itemDto))),
    ),
  )
}

function renderizar() {
  const valor: ValorContextoSessao = {
    carregando: false,
    sessao: null,
    autenticado: true,
    configurado: true,
    entrar: vi.fn(),
    sair: vi.fn(),
  }
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <Contexto.Provider value={valor}>
        <PainelEquipe />
      </Contexto.Provider>
    </MemoryRouter>,
  )
}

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
  usarPadrao()
})

describe('Painel da equipe', () => {
  it('mostra os quatro cartões, outros indicadores e as últimas ocorrências', async () => {
    const { container } = renderizar()

    expect(
      await screen.findByRole('heading', { name: 'Painel da equipe' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Acompanhe os registros e o andamento das solicitações.'),
    ).toBeInTheDocument()

    // Quatro cartões: número + rótulo em texto.
    expect(screen.getByText('Total de registros')).toBeInTheDocument()
    expect(screen.getByText('137')).toBeInTheDocument()
    expect(screen.getByText('Em análise')).toBeInTheDocument()
    expect(screen.getByText('24')).toBeInTheDocument()
    expect(screen.getByText('Em andamento')).toBeInTheDocument()
    expect(screen.getByText('31')).toBeInTheDocument()
    expect(screen.getByText('Resolvidas')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()

    // "Outros indicadores" (§7.6).
    expect(screen.getByRole('heading', { name: 'Outros indicadores' })).toBeInTheDocument()
    expect(screen.getByText('Recebidas')).toBeInTheDocument()
    expect(screen.getByText('Pendentes de análise')).toBeInTheDocument()
    expect(screen.getByText('Prioridade alta pendente')).toBeInTheDocument()
    expect(screen.getByText('Não solucionadas')).toBeInTheDocument()
    expect(screen.getByText('Encaminhamentos')).toBeInTheDocument()
    expect(screen.getByText('Encaminhamentos com protocolo')).toBeInTheDocument()
    expect(screen.getByText('Ocorrências com encaminhamento')).toBeInTheDocument()
    expect(screen.getByText('20')).toBeInTheDocument()

    // Últimas ocorrências: as 5 mais recentes + link "Ver todas".
    expect(screen.getByRole('heading', { name: 'Últimas ocorrências' })).toBeInTheDocument()
    const links = screen.getAllByRole('link', { name: /TL-0000/ })
    expect(links).toHaveLength(5)
    expect(links[0]).toHaveAttribute('href', '/admin/ocorrencias/aaaaaaaa-0000-4000-8000-000000000001')
    expect(screen.getByRole('link', { name: 'Ver todas' })).toHaveAttribute(
      'href',
      '/admin/ocorrencias',
    )

    expect(await axe(container)).toHaveNoViolations()
  })

  it('sem registros, anuncia o estado vazio', async () => {
    servidor.use(
      http.get('*/api/v1/admin/indicadores', () =>
        HttpResponse.json({ ...indicadoresDto, totalOcorrencias: 0 }),
      ),
      http.get('*/api/v1/admin/ocorrencias', () => HttpResponse.json(paginaDe([]))),
    )
    renderizar()

    expect(await screen.findByText('Nenhum registro ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Últimas ocorrências' })).not.toBeInTheDocument()
    expect(screen.queryByText('Total de registros')).not.toBeInTheDocument()
  })

  it('erro mostra a mensagem e "Tentar de novo" recarrega o painel', async () => {
    const usuario = userEvent.setup()
    let tentativas = 0
    servidor.use(
      http.get('*/api/v1/admin/indicadores', () => {
        tentativas += 1
        return tentativas === 1
          ? HttpResponse.json({ title: 'Erro interno' }, { status: 500 })
          : HttpResponse.json(indicadoresDto)
      }),
      http.get('*/api/v1/admin/ocorrencias', () =>
        HttpResponse.json(paginaDe([1, 2, 3, 4, 5].map(itemDto))),
      ),
    )
    renderizar()

    expect(
      await screen.findByText('Não foi possível concluir a requisição (500).'),
    ).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('137')).toBeInTheDocument()
    expect(tentativas).toBe(2)
  })

  it('403 mostra o aviso de permissão sem sair da página', async () => {
    servidor.use(
      http.get('*/api/v1/admin/indicadores', () =>
        HttpResponse.json({ detail: 'Sem papel ADMIN' }, { status: 403 }),
      ),
      http.get('*/api/v1/admin/ocorrencias', () => HttpResponse.json(paginaDe([]))),
    )
    renderizar()

    expect(await screen.findByText('Sem papel ADMIN')).toBeInTheDocument()
    expect(
      screen.getByText('Seu usuário não tem permissão de administrador'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Acesso da equipe' })).not.toBeInTheDocument()
    const artigo = screen.getByRole('article')
    expect(
      within(artigo).getByRole('heading', { name: 'Painel da equipe' }),
    ).toBeInTheDocument()
  })
})
