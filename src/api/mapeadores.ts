/*
 * Conversores DTO ⇄ modelos internos (em português).
 * Único ponto, além de dto.ts e caminhos.ts, que conhece os nomes do contrato.
 */

import type * as Dto from './dto'
import type {
  Encaminhamento,
  FiltroOcorrencia,
  FotoOcorrencia,
  Indicadores,
  ItemHistorico,
  NovaOcorrencia,
  NotaInterna,
  Ocorrencia,
  OcorrenciaResumo,
  Pagina,
  Prioridade,
  ResultadoRegistro,
  Situacao,
} from '../tipos'

export function paraResultadoRegistro(dto: Dto.OcorrenciaCreatedResponse): ResultadoRegistro {
  return {
    numero: dto.number,
    criadoEm: dto.createdAt,
    resumoLocalizacao: dto.localizacaoSummary,
    situacao: dto.status,
    fotos: {
      recebidas: dto.fotos.received,
      salvas: dto.fotos.saved,
      falhas: dto.fotos.failed,
    },
    mensagem: dto.message,
  }
}

export function paraResumoOcorrencia(dto: Dto.AdminOcorrenciaListItem): OcorrenciaResumo {
  return {
    id: dto.id,
    numero: dto.number,
    criadoEm: dto.createdAt,
    tipoResiduo: dto.type,
    volume: dto.estimatedVolume,
    acesso: dto.collectionAcesso,
    drenagem: dto.drenagemRisk,
    situacao: dto.status,
    prioridade: dto.prioridade,
    prioridadeDefinidaManualmente: dto.prioridadeSetManually,
    endereco: dto.addressText,
    pontoReferencia: dto.referenciaPoint,
    temCoordenadas: dto.hasCoordinates,
    totalFotos: dto.fotoCount,
  }
}

export function paraItemHistorico(dto: Dto.HistoricoView): ItemHistorico {
  // changedBy (UUID) é descartado: quem alterou aparece sempre como "Equipe".
  return {
    situacaoAnterior: dto.fromStatus,
    situacaoNova: dto.toStatus,
    observacao: dto.observacao,
    em: dto.changedAt,
  }
}

export function paraEncaminhamento(dto: Dto.EncaminhamentoView): Encaminhamento {
  return {
    id: dto.id,
    destino: dto.destination,
    canal: dto.channel,
    encaminhadoEm: dto.referredAt,
    protocoloOrgao: dto.protocolNumber,
    textoSolicitacao: dto.requestText,
    criadoEm: dto.createdAt,
  }
}

export function paraNotaInterna(dto: Dto.ObservacaoView): NotaInterna {
  // authorId (UUID) é descartado: a autoria aparece como "Equipe".
  return {
    id: dto.id,
    corpo: dto.body,
    criadoEm: dto.createdAt,
  }
}

export function paraFoto(dto: Dto.FotoView): FotoOcorrencia {
  return {
    id: dto.id,
    url: dto.url,
    criadoEm: dto.createdAt,
  }
}

export function paraOcorrencia(dto: Dto.AdminOcorrenciaDetail): Ocorrencia {
  return {
    id: dto.id,
    numero: dto.number,
    criadoEm: dto.createdAt,
    atualizadoEm: dto.updatedAt,
    tipoResiduo: dto.type,
    volume: dto.estimatedVolume,
    acesso: dto.collectionAcesso,
    drenagem: dto.drenagemRisk,
    observacoesMorador: dto.observacaos,
    latitude: dto.latitude,
    longitude: dto.longitude,
    precisaoMetros: dto.precisaoMeters,
    endereco: dto.addressText,
    pontoReferencia: dto.referenciaPoint,
    origemLocalizacao: dto.localizacaoSource,
    situacao: dto.status,
    prioridade: dto.prioridade,
    motivosPrioridade: dto.prioridadeReasons.map((motivo) => ({
      codigo: motivo.code,
      rotulo: motivo.label,
    })),
    prioridadeDefinidaManualmente: dto.prioridadeSetManually,
    motivoPrioridadeManual: dto.manualPrioridadeReason,
    areaVulneravel: dto.inVulneravelArea,
    resolvidoEm: dto.resolvedAt,
    observacaoResolucao: dto.resolutionObservacao,
    historico: dto.historico.map(paraItemHistorico),
    encaminhamentos: dto.encaminhamentos.map(paraEncaminhamento),
    notasInternas: dto.observacaosInternal.map(paraNotaInterna),
    fotos: dto.fotos.map(paraFoto),
  }
}

export function paraPagina<TDto, TInt>(
  dto: Dto.Pagina<TDto>,
  converter: (item: TDto) => TInt,
): Pagina<TInt> {
  return {
    itens: dto.content.map(converter),
    pagina: dto.page,
    tamanho: dto.size,
    totalItens: dto.totalElements,
    totalPaginas: dto.totalPages,
  }
}

export function paraIndicadores(dto: Dto.Indicadores): Indicadores {
  return {
    totalRegistros: dto.totalOcorrencias,
    recebidas: dto.received,
    emAnalise: dto.inAnalysis,
    pendentesAnalise: dto.pendingAnalysis,
    emAndamento: dto.forwardedOrAwaiting,
    encaminhadas: dto.forwarded,
    aguardandoAtendimento: dto.awaitingService,
    resolvidas: dto.resolved,
    naoSolucionadas: dto.unresolved,
    prioridadeAltaPendente: dto.highPrioridadePending,
    totalEncaminhamentos: dto.totalEncaminhamentos,
    encaminhamentosComProtocolo: dto.encaminhamentosWithProtocol,
    ocorrenciasComEncaminhamento: dto.ocorrenciasWithEncaminhamento,
  }
}

export function paraRequestRegistro(interno: NovaOcorrencia): Dto.PublicOcorrenciaRequest {
  return {
    type: interno.tipoResiduo,
    estimatedVolume: interno.volume,
    collectionAcesso: interno.acesso,
    drenagemRisk: interno.drenagem,
    observacaos: interno.observacoes ?? null,
    latitude: interno.latitude,
    longitude: interno.longitude,
    precisaoMeters: interno.precisaoMetros,
    addressText: interno.endereco ?? null,
    referenciaPoint: interno.pontoReferencia ?? null,
  }
}

export function paraRequestFiltro(filtro: FiltroOcorrencia): Dto.FiltrosOcorrencia {
  return {
    status: filtro.situacao,
    type: filtro.tipo,
    prioridade: filtro.prioridade,
    hasCoordinates: filtro.comCoordenadas,
    from: filtro.de,
    to: filtro.ate,
    q: filtro.busca,
    page: filtro.pagina,
    size: filtro.tamanho,
  }
}

/** PATCH …/status (§7.8): `observacao` só vai quando há texto. */
export function paraRequestStatus(
  situacao: Situacao,
  observacao?: string | null,
): Dto.StatusChangeRequest {
  const request: Dto.StatusChangeRequest = { status: situacao }
  if (observacao) request.observacao = observacao
  return request
}

/** PATCH …/prioridade (§7.9): `reason` é opcional. */
export function paraRequestPrioridade(
  prioridade: Prioridade,
  motivo?: string | null,
): Dto.PrioridadeChangeRequest {
  const request: Dto.PrioridadeChangeRequest = { prioridade }
  if (motivo) request.reason = motivo
  return request
}

/** PATCH …/vulneravel-area (§7.10): aceita `true`, `false` ou `null`. */
export function paraRequestAreaVulneravel(
  valor: boolean | null,
): Dto.VulneravelAreaRequest {
  return { inVulneravelArea: valor }
}

/** PATCH …/localizacao (§7.11): precisão opcional. */
export function paraRequestLocalizacao(coordenadas: {
  latitude: number
  longitude: number
  precisaoMetros?: number | null
}): Dto.LocalizacaoConfirmRequest {
  const request: Dto.LocalizacaoConfirmRequest = {
    latitude: coordenadas.latitude,
    longitude: coordenadas.longitude,
  }
  if (coordenadas.precisaoMetros !== undefined && coordenadas.precisaoMetros !== null) {
    request.precisaoMeters = coordenadas.precisaoMetros
  }
  return request
}

/** POST …/observacaos (§7.12): nota interna. */
export function paraRequestNota(corpo: string): Dto.ObservacaoCreateRequest {
  return { body: corpo }
}

/** POST …/encaminhamentos (§7.14): campos vazios ficam de fora. */
export function paraRequestEncaminhamento(dados: {
  destino: string
  canal: string
  encaminhadoEm?: string
  protocoloOrgao?: string
  textoSolicitacao?: string
}): Dto.EncaminhamentoCriarRequest {
  const request: Dto.EncaminhamentoCriarRequest = {
    destination: dados.destino,
    channel: dados.canal,
  }
  if (dados.encaminhadoEm) request.referredAt = dados.encaminhadoEm
  if (dados.protocoloOrgao) request.protocolNumber = dados.protocoloOrgao
  if (dados.textoSolicitacao) request.requestText = dados.textoSolicitacao
  return request
}

/**
 * Monta a query string da listagem/export com os nomes do contrato
 * (API-FRONT §7.4/§7.15). Campos vazios ficam de fora.
 */
export function paraQueryFiltro(dto: Dto.FiltrosOcorrencia): string {
  const params = new URLSearchParams()
  if (dto.status) params.set('status', dto.status)
  if (dto.type) params.set('type', dto.type)
  if (dto.prioridade) params.set('prioridade', dto.prioridade)
  if (dto.hasCoordinates !== undefined) params.set('hasCoordinates', String(dto.hasCoordinates))
  if (dto.from) params.set('from', dto.from)
  if (dto.to) params.set('to', dto.to)
  if (dto.q) params.set('q', dto.q)
  if (dto.page !== undefined) params.set('page', String(dto.page))
  if (dto.size !== undefined) params.set('size', String(dto.size))
  return params.toString()
}
