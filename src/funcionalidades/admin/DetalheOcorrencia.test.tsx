import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { http, HttpResponse, type DefaultBodyType } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { Contexto, type ValorContextoSessao } from '../../autenticacao/contexto'
import { DetalheOcorrencia } from './DetalheOcorrencia'

/*
 * Fase 5 — Detalhe (§7.8, §12.6, §12.7): leitura completa com seções e
 * âncoras, estados 404/403/erro/carregando, ações do resumo com validação
 * local (observação obrigatória ao resolver e ao reabrir), fotos com
 * diálogo e 503, encaminhamentos (gerar/copiar/registrar) e notas.
 */

const servidor = setupServer()
const idRegistro = 'aaaaaaaa-0000-4000-8000-000000000001'

let buscas = 0
let dtoBase: Record<string, unknown>
let corposStatus: Array<Record<string, unknown>>
let corposPrioridade: Array<Record<string, unknown>>
let corposArea: Array<Record<string, unknown>>
let corposLocalizacao: Array<Record<string, unknown>>
let corposNota: Array<Record<string, unknown>>
let corposEncaminhamento: Array<Record<string, unknown>>
let remocoes: string[]

function detalheDto(parcial: Record<string, unknown> = {}) {
  return {
    id: idRegistro,
    number: 12,
    createdAt: '2026-11-24T13:05:00.000Z',
    updatedAt: null,
    type: 'ENTULHO',
    estimatedVolume: 'MEDIO',
    collectionAcesso: 'DIFICIL',
    drenagemRisk: 'NAO_SEI',
    observacaos: 'Acumulado há duas semanas',
    latitude: -22.505,
    longitude: -43.178,
    precisaoMeters: 12.5,
    addressText: 'Rua das Flores, 100',
    referenciaPoint: 'perto da escola',
    localizacaoSource: 'GPS',
    status: 'EM_ANALISE',
    prioridade: 'MEDIA',
    prioridadeReasons: [
      { code: 'DRENAGEM_INCERTA', label: 'Situação de drenagem não confirmada' },
      { code: 'VOLUME_MEDIO', label: 'Volume médio de resíduos' },
    ],
    prioridadeSetManually: false,
    manualPrioridadeReason: null,
    inVulneravelArea: null,
    resolvedAt: null,
    resolvedConfirmedBy: null,
    resolutionObservacao: null,
    historico: [
      {
        fromStatus: null,
        toStatus: 'RECEBIDA',
        changedBy: null,
        observacao: null,
        changedAt: '2026-11-24T13:05:00.000Z',
      },
      {
        fromStatus: 'RECEBIDA',
        toStatus: 'EM_ANALISE',
        changedBy: 'uuid-da-equipe',
        observacao: 'Em análise pela equipe',
        changedAt: '2026-11-25T09:00:00.000Z',
      },
    ],
    encaminhamentos: [],
    observacaosInternal: [],
    fotos: [
      { id: 'foto-1', url: 'https://exemplo.test/foto-1.jpg', createdAt: '2026-11-24T13:05:01.000Z' },
    ],
    ...parcial,
  }
}

function problema(status: number, detail: string) {
  return HttpResponse.json({ type: 'about:blank#problem', title: 'Erro', status, detail }, { status })
}

function usarPadrao() {
  servidor.use(
    http.get('*/api/v1/admin/ocorrencias/:id', () => {
      buscas += 1
      return HttpResponse.json(detalheDto(dtoBase))
    }),
    http.patch('*/api/v1/admin/ocorrencias/:id/status', async ({ request }) => {
      const corpo = (await request.json()) as Record<string, unknown>
      corposStatus.push(corpo)
      return HttpResponse.json(detalheDto({ ...dtoBase, status: corpo.status }))
    }),
    http.patch('*/api/v1/admin/ocorrencias/:id/prioridade', async ({ request }) => {
      const corpo = (await request.json()) as Record<string, unknown>
      corposPrioridade.push(corpo)
      return HttpResponse.json(
        detalheDto({
          ...dtoBase,
          prioridade: corpo.prioridade,
          prioridadeSetManually: true,
          manualPrioridadeReason: corpo.reason ?? null,
        }),
      )
    }),
    http.patch('*/api/v1/admin/ocorrencias/:id/vulneravel-area', async ({ request }) => {
      const corpo = (await request.json()) as Record<string, unknown>
      corposArea.push(corpo)
      return HttpResponse.json(detalheDto({ ...dtoBase, inVulneravelArea: corpo.inVulneravelArea }))
    }),
    http.patch('*/api/v1/admin/ocorrencias/:id/localizacao', async ({ request }) => {
      const corpo = (await request.json()) as Record<string, unknown>
      corposLocalizacao.push(corpo)
      return HttpResponse.json(
        detalheDto({
          ...dtoBase,
          latitude: corpo.latitude,
          longitude: corpo.longitude,
          precisaoMeters: corpo.precisaoMeters ?? null,
          localizacaoSource: 'CONFIRMADA_PELA_EQUIPE',
        }),
      )
    }),
    http.post('*/api/v1/admin/ocorrencias/:id/observacaos', async ({ request }) => {
      const corpo = (await request.json()) as Record<string, unknown>
      corposNota.push(corpo)
      return HttpResponse.json(
        { id: 15, authorId: 'uuid-da-equipe', body: corpo.body, createdAt: '2026-11-25T09:10:00.000Z' },
        { status: 201 },
      )
    }),
    http.post('*/api/v1/admin/ocorrencias/:id/encaminhamentos', async ({ request }) => {
      const corpo = (await request.json()) as Record<string, unknown>
      corposEncaminhamento.push(corpo)
      return HttpResponse.json(
        {
          id: 7,
          destination: corpo.destination,
          channel: corpo.channel,
          referredAt: corpo.referredAt ?? '2026-11-25T10:00:00.000Z',
          protocolNumber: corpo.protocolNumber ?? null,
          requestText: corpo.requestText ?? 'TEXTO GERADO PELA API',
          referredBy: 'uuid-da-equipe',
          createdAt: '2026-11-25T10:00:00.000Z',
        },
        { status: 201 },
      )
    }),
    http.get('*/api/v1/admin/ocorrencias/:id/encaminhamento-text', () =>
      new HttpResponse('SOLICITAÇÃO DE COLETA — Território Limpo', {
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      }),
    ),
    http.delete('*/api/v1/admin/ocorrencias/:id/fotos/:fotoId', ({ params }) => {
      remocoes.push(String(params.fotoId))
      return new HttpResponse(null, { status: 204 })
    }),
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
    <MemoryRouter initialEntries={[`/admin/ocorrencias/${idRegistro}`]}>
      <Contexto.Provider value={valor}>
        <Routes>
          <Route path="/admin/ocorrencias/:id" element={<DetalheOcorrencia />} />
        </Routes>
      </Contexto.Provider>
    </MemoryRouter>,
  )
}

async function abrirDetalhe() {
  renderizar()
  return screen.findByRole('heading', { level: 1, name: 'TL-000012' })
}

beforeAll(() => {
  servidor.listen()
  // jsdom não implementa showModal/close: espelha o comportamento da plataforma.
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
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
  vi.clearAllMocks()
  buscas = 0
  dtoBase = {}
  corposStatus = []
  corposPrioridade = []
  corposArea = []
  corposLocalizacao = []
  corposNota = []
  corposEncaminhamento = []
  remocoes = []
  usarPadrao()
})

describe('Detalhe da ocorrência', () => {
  it('mostra as cinco seções, o resumo completo e é acessível', async () => {
    dtoBase = {
      encaminhamentos: [
        {
          id: 7,
          destination: 'Saneamento Básico',
          channel: 'E-mail',
          referredAt: '2026-11-25T10:00:00.000Z',
          protocolNumber: '2026-123',
          requestText: 'SOLICITAÇÃO DE COLETA\nRua das Flores, 100',
          referredBy: 'uuid-da-equipe',
          createdAt: '2026-11-25T10:00:00.000Z',
        },
      ],
      observacaosInternal: [
        {
          id: 15,
          authorId: 'uuid-da-equipe',
          body: 'Verificado in loco, ponto confirmado.',
          createdAt: '2026-11-25T09:10:00.000Z',
        },
      ],
      fotos: [
        { id: 'foto-1', url: 'https://exemplo.test/foto-1.jpg', createdAt: '2026-11-24T13:05:01.000Z' },
        { id: 'foto-2', url: null, createdAt: '2026-11-24T13:05:02.000Z' },
      ],
    }
    const { container } = renderizar()

    const titulo = await screen.findByRole('heading', { level: 1, name: 'TL-000012' })
    const cabecalho = titulo.closest('header') as HTMLElement
    expect(within(cabecalho).getByText('Em análise')).toBeInTheDocument()
    expect(within(cabecalho).getByText('Média')).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Seções do registro' })
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Resumo',
      'Fotos',
      'Histórico',
      'Encaminhamentos',
      'Notas internas',
    ])
    expect(within(nav).getByRole('link', { name: 'Fotos' })).toHaveAttribute(
      'href',
      '#detalhe-fotos',
    )

    // Resumo
    expect(screen.getByText('Entulho ou restos de obra')).toBeInTheDocument()
    expect(screen.getByText('Médio')).toBeInTheDocument()
    expect(screen.getByText('Acesso difícil')).toBeInTheDocument()
    expect(screen.getByText('Não sei')).toBeInTheDocument()
    expect(screen.getByText('Acumulado há duas semanas')).toBeInTheDocument()
    expect(screen.getByText('Rua das Flores, 100')).toBeInTheDocument()
    expect(screen.getByText('perto da escola')).toBeInTheDocument()
    expect(screen.getByText('-22.505000, -43.178000')).toBeInTheDocument()
    expect(screen.getByText(/Precisão aproximada de 12,5 m\./)).toBeInTheDocument()
    expect(screen.getByText('GPS do aparelho')).toBeInTheDocument()
    expect(screen.getByText('Situação de drenagem não confirmada')).toBeInTheDocument()
    expect(screen.getByText('Volume médio de resíduos')).toBeInTheDocument()
    // O rótulo "Área vulnerável verificada" também é legenda do formulário.
    const resumo = container.querySelector('.detalhe__resumo') as HTMLElement
    expect(within(resumo).getByText('Área vulnerável verificada').nextElementSibling).toHaveTextContent(
      'Não verificado',
    )
    const mapa = screen.getByRole('link', { name: 'Abrir no mapa (nova aba)' })
    expect(mapa).toHaveAttribute('href', 'https://www.google.com/maps?q=-22.505,-43.178')
    expect(mapa).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.queryByText('Resolvida em')).not.toBeInTheDocument()

    // Fotos
    expect(screen.getByAltText('Foto 1 do registro TL-000012')).toBeInTheDocument()
    expect(screen.getByText('Foto indisponível no momento')).toBeInTheDocument()

    // Histórico
    expect(screen.getByText('Registro criado')).toBeInTheDocument()
    expect(screen.getByText('de Recebida para Em análise')).toBeInTheDocument()
    expect(screen.getByText('Alterado por: Equipe')).toBeInTheDocument()
    expect(screen.getByText('Em análise pela equipe')).toBeInTheDocument()

    // Encaminhamentos e notas
    expect(screen.getByText('Saneamento Básico')).toBeInTheDocument()
    expect(screen.getByText('Protocolo do órgão: 2026-123')).toBeInTheDocument()
    expect(screen.getByText(/SOLICITAÇÃO DE COLETA/)).toBeInTheDocument()
    expect(screen.getByText('Verificado in loco, ponto confirmado.')).toBeInTheDocument()
    expect(screen.getByText('Visível apenas para a equipe.')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('sem registro corresponde à página 404 com link para a lista', async () => {
    servidor.use(
      http.get('*/api/v1/admin/ocorrencias/:id', () =>
        problema(404, 'Ocorrência não encontrada.'),
      ),
    )
    renderizar()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Registro não encontrado' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ocorrência não encontrada.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Voltar para a lista de ocorrências' }),
    ).toHaveAttribute('href', '/admin/ocorrencias')
  })

  it('403 mostra o aviso de permissão sem redirecionar', async () => {
    servidor.use(
      http.get('*/api/v1/admin/ocorrencias/:id', () => problema(403, 'Acesso negado.')),
    )
    renderizar()

    expect(
      await screen.findByText('Seu usuário não tem permissão de administrador'),
    ).toBeInTheDocument()
    expect(screen.getByText('Acesso negado.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: /^TL-/ })).not.toBeInTheDocument()
  })

  it('erro de carga mostra a mensagem e "Tentar de novo" recarrega', async () => {
    const usuario = userEvent.setup()
    let tentativas = 0
    servidor.use(
      http.get('*/api/v1/admin/ocorrencias/:id', () => {
        tentativas += 1
        return tentativas === 1
          ? problema(500, 'Erro interno no servidor.')
          : HttpResponse.json(detalheDto(dtoBase))
      }),
    )
    renderizar()

    expect(await screen.findByText('Erro interno no servidor.')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'TL-000012' })).toBeInTheDocument()
    expect(tentativas).toBe(2)
  })

  it('anuncia o carregamento antes de entregar o detalhe', async () => {
    let liberar: (() => void) | null = null
    servidor.use(
      http.get(
        '*/api/v1/admin/ocorrencias/:id',
        () =>
          new Promise<HttpResponse<DefaultBodyType>>((resolver) => {
            liberar = () => resolver(HttpResponse.json(detalheDto(dtoBase)))
          }),
      ),
    )
    renderizar()

    expect(screen.getByRole('status')).toHaveTextContent('Carregando o registro…')
    expect(screen.getByRole('article')).toHaveAttribute('aria-busy', 'true')

    // A interceptação do MSW é assíncronica: espera a captura antes de liberar.
    await waitFor(() => expect(liberar).not.toBeNull())
    await act(async () => {
      liberar?.()
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'TL-000012' })).toBeInTheDocument()
  })

  it('falha ao carregar uma foto refaz a busca do detalhe uma única vez', async () => {
    renderizar()
    const primeira = await screen.findByAltText('Foto 1 do registro TL-000012')
    expect(buscas).toBe(1)

    fireEvent.error(primeira)

    await waitFor(() => expect(buscas).toBe(2))

    const segunda = await screen.findByAltText('Foto 1 do registro TL-000012')
    fireEvent.error(segunda)
    await new Promise((resolver) => setTimeout(resolver, 20))

    expect(buscas).toBe(2)
  })

  it('exige observação ao marcar como resolvida, sem enviar requisição', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.selectOptions(screen.getByLabelText(/^Situação de destino/), 'RESOLVIDA')
    expect(screen.getByText(/Obrigatória nesta situação/)).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Atualizar situação' }))

    expect(
      await screen.findByText(
        'Informe a confirmação de que o local foi atendido para marcar como resolvida.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^Observação/)).toHaveAttribute('aria-invalid', 'true')
    expect(corposStatus).toHaveLength(0)
  })

  it('exige motivo ao reabrir uma ocorrência resolvida e mostra os dados de resolução', async () => {
    dtoBase = {
      status: 'RESOLVIDA',
      resolvedAt: '2026-11-26T12:00:00.000Z',
      resolutionObservacao: 'Local atendido pela equipe em 25/11.',
      prioridadeSetManually: true,
      manualPrioridadeReason: 'Retorno da equipe: ponto confirmado',
    }
    const usuario = userEvent.setup()
    await abrirDetalhe()

    expect(screen.getByText('Resolvida em')).toBeInTheDocument()
    expect(screen.getByText('Local atendido pela equipe em 25/11.')).toBeInTheDocument()
    expect(
      screen.getByText(/^Prioridade definida manualmente pela equipe/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Obrigatória nesta situação/)).toBeInTheDocument()

    await usuario.selectOptions(screen.getByLabelText(/^Situação de destino/), 'EM_ANALISE')
    await usuario.click(screen.getByRole('button', { name: 'Atualizar situação' }))

    expect(
      await screen.findByText('Informe o motivo para reabrir uma ocorrência já resolvida.'),
    ).toBeInTheDocument()
    expect(corposStatus).toHaveLength(0)
  })

  it('destino igual à situação atual bloqueia a requisição', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.selectOptions(screen.getByLabelText(/^Situação de destino/), 'EM_ANALISE')
    await usuario.click(screen.getByRole('button', { name: 'Atualizar situação' }))

    expect(await screen.findByText('A ocorrência já está nesta situação.')).toBeInTheDocument()
    expect(corposStatus).toHaveLength(0)
  })

  it('409 da API aparece junto do formulário de situação', async () => {
    servidor.use(
      http.patch('*/api/v1/admin/ocorrencias/:id/status', async ({ request }) => {
        corposStatus.push((await request.json()) as Record<string, unknown>)
        return problema(409, 'A ocorrência já está nesta situação.')
      }),
    )
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.selectOptions(screen.getByLabelText(/^Situação de destino/), 'ENCAMINHADA')
    await usuario.click(screen.getByRole('button', { name: 'Atualizar situação' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A ocorrência já está nesta situação.',
    )
    expect(corposStatus).toHaveLength(1)
  })

  it('422 da API aparece junto do formulário de situação', async () => {
    servidor.use(
      http.patch('*/api/v1/admin/ocorrencias/:id/status', () =>
        problema(422, 'Informe o motivo para reabrir uma ocorrência já resolvida.'),
      ),
    )
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.selectOptions(screen.getByLabelText(/^Situação de destino/), 'ENCAMINHADA')
    await usuario.click(screen.getByRole('button', { name: 'Atualizar situação' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Informe o motivo para reabrir uma ocorrência já resolvida.',
    )
  })

  it('sucesso na situação substitui o estado local sem novo fetch', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()
    expect(buscas).toBe(1)

    await usuario.selectOptions(screen.getByLabelText(/^Situação de destino/), 'ENCAMINHADA')
    await usuario.click(screen.getByRole('button', { name: 'Atualizar situação' }))

    expect(await screen.findByText('Situação atualizada.')).toBeInTheDocument()
    expect(corposStatus).toEqual([{ status: 'ENCAMINHADA' }])
    expect(buscas).toBe(1)
    expect(screen.getByLabelText(/^Situação de destino/)).toHaveValue('')
    const cabecalho = screen
      .getByRole('heading', { level: 1, name: 'TL-000012' })
      .closest('header') as HTMLElement
    expect(within(cabecalho).getByText('Encaminhada ao serviço responsável')).toBeInTheDocument()
  })

  it('prioridade valida o preenchimento e envia o corpo do contrato', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.click(screen.getByRole('button', { name: 'Atualizar prioridade' }))
    expect(await screen.findByText('Selecione a prioridade.')).toBeInTheDocument()
    expect(corposPrioridade).toHaveLength(0)

    await usuario.selectOptions(screen.getByLabelText(/^Nova prioridade/), 'ALTA')
    fireEvent.change(screen.getByLabelText(/^Motivo/), { target: { value: 'x'.repeat(501) } })
    await usuario.click(screen.getByRole('button', { name: 'Atualizar prioridade' }))
    expect(await screen.findByText('O motivo pode ter no máximo 500 caracteres.')).toBeInTheDocument()
    expect(corposPrioridade).toHaveLength(0)

    fireEvent.change(screen.getByLabelText(/^Motivo/), {
      target: { value: 'Retorno da equipe: risco iminente' },
    })
    await usuario.click(screen.getByRole('button', { name: 'Atualizar prioridade' }))

    expect(await screen.findByText('Prioridade atualizada.')).toBeInTheDocument()
    expect(corposPrioridade).toEqual([
      { prioridade: 'ALTA', reason: 'Retorno da equipe: risco iminente' },
    ])
  })

  it('área vulnerável parte de "não verificado" e envia o valor escolhido', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    expect(screen.getByRole('radio', { name: 'Não verificado' })).toBeChecked()

    await usuario.click(screen.getByRole('radio', { name: 'Sim' }))
    await usuario.click(screen.getByRole('button', { name: 'Atualizar área vulnerável' }))

    expect(await screen.findByText('Área vulnerável atualizada.')).toBeInTheDocument()
    expect(corposArea).toEqual([{ inVulneravelArea: true }])
  })

  it('localização valida faixa e precisão sem enviar requisição', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    fireEvent.change(screen.getByLabelText(/^Latitude/), { target: { value: '' } })
    await usuario.click(screen.getByRole('button', { name: 'Confirmar localização' }))
    expect(await screen.findByText('Informe a latitude.')).toBeInTheDocument()
    expect(corposLocalizacao).toHaveLength(0)

    fireEvent.change(screen.getByLabelText(/^Latitude/), { target: { value: '999' } })
    await usuario.click(screen.getByRole('button', { name: 'Confirmar localização' }))
    expect(await screen.findByText('A latitude deve estar entre -90 e 90.')).toBeInTheDocument()
    expect(corposLocalizacao).toHaveLength(0)

    fireEvent.change(screen.getByLabelText(/^Latitude/), { target: { value: '-22.505' } })
    fireEvent.change(screen.getByLabelText(/^Precisão aproximada/), { target: { value: '-1' } })
    await usuario.click(screen.getByRole('button', { name: 'Confirmar localização' }))
    expect(await screen.findByText('A precisão não pode ser negativa.')).toBeInTheDocument()
    expect(corposLocalizacao).toHaveLength(0)
  })

  it('localização confirmada envia latitude, longitude e precisão', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    fireEvent.change(screen.getByLabelText(/^Latitude/), { target: { value: '-22.6' } })
    await usuario.click(screen.getByRole('button', { name: 'Confirmar localização' }))

    expect(await screen.findByText('Localização confirmada.')).toBeInTheDocument()
    expect(corposLocalizacao).toEqual([
      { latitude: -22.6, longitude: -43.178, precisaoMeters: 12.5 },
    ])
    expect(buscas).toBe(1)
  })

  it('remover foto pede confirmação com foco no botão seguro e remove em 204', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.click(screen.getByRole('button', { name: 'Remover foto 1' }))

    const dialogo = screen.getByRole('dialog', { name: 'Remover foto' })
    expect(dialogo).toHaveAttribute('open')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()

    await usuario.click(within(dialogo).getByRole('button', { name: 'Remover' }))

    expect(await screen.findByText('Foto removida.')).toBeInTheDocument()
    expect(remocoes).toEqual(['foto-1'])
    expect(screen.queryByAltText('Foto 1 do registro TL-000012')).not.toBeInTheDocument()
    expect(dialogo).not.toHaveAttribute('open')
  })

  it('503 na remoção mantém a foto e mostra a mensagem de nova tentativa', async () => {
    servidor.use(
      http.delete('*/api/v1/admin/ocorrencias/:id/fotos/:fotoId', () =>
        problema(503, 'O armazenamento de fotos não está configurado. A foto não foi removida.'),
      ),
    )
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.click(screen.getByRole('button', { name: 'Remover foto 1' }))
    await usuario.click(
      within(screen.getByRole('dialog', { name: 'Remover foto' })).getByRole('button', {
        name: 'Remover',
      }),
    )

    expect(
      await screen.findByText('Não foi possível remover a foto. Tente novamente.'),
    ).toBeInTheDocument()
    expect(screen.getByAltText('Foto 1 do registro TL-000012')).toBeInTheDocument()
    expect(remocoes).toHaveLength(0)
  })

  it('gera o texto de encaminhamento e copia com a Clipboard API', async () => {
    const usuario = userEvent.setup()
    // O user-event instala a própria cópia da Clipboard API: um registrador
    // local substitui depois do setup para observar as chamadas.
    const copias: string[] = []
    let bloquearCopia = false
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (texto: string) => {
          if (bloquearCopia) return Promise.reject(new Error('bloqueado'))
          copias.push(texto)
          return Promise.resolve()
        },
      },
    })
    await abrirDetalhe()

    await usuario.click(screen.getByRole('button', { name: 'Gerar texto' }))

    const areaGerada = await screen.findByLabelText(/^Texto gerado pelo sistema/)
    expect(areaGerada).toHaveValue('SOLICITAÇÃO DE COLETA — Território Limpo')
    expect(areaGerada).toHaveAttribute('readonly')
    expect(screen.getByRole('checkbox', { name: 'Usar o texto gerado pelo sistema' })).toBeChecked()
    expect(screen.getByLabelText(/^Texto da solicitação/)).toHaveValue(
      'SOLICITAÇÃO DE COLETA — Território Limpo',
    )
    expect(screen.getByLabelText(/^Texto da solicitação/)).toHaveAttribute('readonly')

    await usuario.click(screen.getByRole('button', { name: 'Copiar' }))

    expect(await screen.findByText('Texto copiado.')).toBeInTheDocument()
    expect(copias).toEqual(['SOLICITAÇÃO DE COLETA — Território Limpo'])

    // Alternativa: seleção do texto quando a cópia automática falha.
    bloquearCopia = true
    await usuario.click(screen.getByRole('button', { name: 'Copiar' }))

    expect(await screen.findByText(/Não foi possível copiar automaticamente/)).toBeInTheDocument()
    expect(screen.queryByText('Texto copiado.')).not.toBeInTheDocument()
  })

  it('registrar encaminhamento valida os campos e avisa que não muda a situação', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.click(screen.getByRole('button', { name: 'Registrar encaminhamento' }))
    expect(await screen.findByText('Informe o destino do encaminhamento.')).toBeInTheDocument()
    expect(screen.getByText('Informe o canal utilizado.')).toBeInTheDocument()
    expect(corposEncaminhamento).toHaveLength(0)

    await usuario.type(screen.getByLabelText(/^Destino/), 'Saneamento Básico')
    await usuario.type(screen.getByLabelText(/^Canal/), 'E-mail')
    fireEvent.change(screen.getByLabelText(/^Data e hora do encaminhamento/), {
      target: { value: '2026-11-25T10:00' },
    })
    await usuario.type(screen.getByLabelText(/^Protocolo do órgão/), '2026-123')
    await usuario.click(screen.getByRole('button', { name: 'Registrar encaminhamento' }))

    expect(await screen.findByText(/Registrar o encaminhamento não muda a situação/)).toBeInTheDocument()
    expect(corposEncaminhamento).toHaveLength(1)
    expect(corposEncaminhamento[0]).toEqual({
      destination: 'Saneamento Básico',
      channel: 'E-mail',
      referredAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      protocolNumber: '2026-123',
    })
    expect(screen.getByText('Saneamento Básico')).toBeInTheDocument()
    expect(screen.getByText('Protocolo do órgão: 2026-123')).toBeInTheDocument()
  })

  it('envia o texto digitado quando "usar o texto gerado" está desmarcado', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.click(screen.getByRole('checkbox', { name: 'Usar o texto gerado pelo sistema' }))
    const areaTexto = screen.getByLabelText(/^Texto da solicitação/)
    expect(areaTexto).not.toHaveAttribute('readonly')
    await usuario.type(areaTexto, 'Texto particular da equipe')
    await usuario.type(screen.getByLabelText(/^Destino/), 'CET')
    await usuario.type(screen.getByLabelText(/^Canal/), 'Telefone')
    await usuario.click(screen.getByRole('button', { name: 'Registrar encaminhamento' }))

    expect(await screen.findByText(/Registrar o encaminhamento não muda a situação/)).toBeInTheDocument()
    expect(corposEncaminhamento[0]).toEqual({
      destination: 'CET',
      channel: 'Telefone',
      requestText: 'Texto particular da equipe',
    })
  })

  it('nota interna valida o corpo e entra na lista após o envio', async () => {
    const usuario = userEvent.setup()
    await abrirDetalhe()

    await usuario.click(screen.getByRole('button', { name: 'Adicionar nota' }))
    expect(await screen.findByText('Escreva o texto da nota.')).toBeInTheDocument()
    expect(corposNota).toHaveLength(0)

    await usuario.type(screen.getByLabelText(/^Nota interna/), 'Verificado in loco, ponto confirmado.')
    await usuario.click(screen.getByRole('button', { name: 'Adicionar nota' }))

    expect(await screen.findByText('Nota adicionada.')).toBeInTheDocument()
    expect(corposNota).toEqual([{ body: 'Verificado in loco, ponto confirmado.' }])
    expect(screen.getByText('Verificado in loco, ponto confirmado.')).toBeInTheDocument()
    expect(buscas).toBe(1)
  })
})
