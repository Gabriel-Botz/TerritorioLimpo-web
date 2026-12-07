/*
 * Detalhe da ocorrência e suas ações (API-FRONT §7.5–§7.14).
 * Os nomes do contrato vivem em dto.ts, caminhos.ts e mapeadores.ts.
 *
 * Regra do §7.8: todo PATCH/POST (exceto DELETE de foto e nota) devolve o
 * `AdminOcorrenciaDetail` atualizado — a tela substitui o estado local.
 */

import type { Encaminhamento, NotaInterna, Ocorrencia, Prioridade, Situacao } from '../tipos'
import type * as Dto from './dto'
import { caminhos } from './caminhos'
import { requisitar, requisitarTexto } from './http'
import {
  paraEncaminhamento,
  paraNotaInterna,
  paraOcorrencia,
  paraRequestAreaVulneravel,
  paraRequestEncaminhamento,
  paraRequestLocalizacao,
  paraRequestNota,
  paraRequestPrioridade,
  paraRequestStatus,
} from './mapeadores'

/** Detalhe completo (§7.5). */
export async function buscarDetalhe(id: string): Promise<Ocorrencia> {
  const resposta = await requisitar<Dto.AdminOcorrenciaDetail>(
    caminhos.admin.detalheOcorrencia(id),
  )
  return paraOcorrencia(resposta)
}

/** Muda a situação (§7.8); a resposta é o detalhe atualizado. */
export async function mudarSituacao(
  id: string,
  situacao: Situacao,
  observacao?: string,
): Promise<Ocorrencia> {
  const resposta = await requisitar<Dto.AdminOcorrenciaDetail>(caminhos.admin.situacao(id), {
    metodo: 'PATCH',
    corpo: paraRequestStatus(situacao, observacao),
  })
  return paraOcorrencia(resposta)
}

/** Define a prioridade manualmente (§7.9). */
export async function definirPrioridade(
  id: string,
  prioridade: Prioridade,
  motivo?: string,
): Promise<Ocorrencia> {
  const resposta = await requisitar<Dto.AdminOcorrenciaDetail>(caminhos.admin.prioridade(id), {
    metodo: 'PATCH',
    corpo: paraRequestPrioridade(prioridade, motivo),
  })
  return paraOcorrencia(resposta)
}

/** Marca/desmarca a área vulnerável (§7.10); `null` = não verificado. */
export async function marcarAreaVulneravel(
  id: string,
  valor: boolean | null,
): Promise<Ocorrencia> {
  const resposta = await requisitar<Dto.AdminOcorrenciaDetail>(
    caminhos.admin.areaVulneravel(id),
    { metodo: 'PATCH', corpo: paraRequestAreaVulneravel(valor) },
  )
  return paraOcorrencia(resposta)
}

/** Confirma/corrige as coordenadas (§7.11). */
export async function confirmarLocalizacao(
  id: string,
  coordenadas: { latitude: number; longitude: number; precisaoMetros?: number | null },
): Promise<Ocorrencia> {
  const resposta = await requisitar<Dto.AdminOcorrenciaDetail>(
    caminhos.admin.localizacao(id),
    { metodo: 'PATCH', corpo: paraRequestLocalizacao(coordenadas) },
  )
  return paraOcorrencia(resposta)
}

/** Adiciona uma nota interna (§7.12); devolve só a nota criada. */
export async function adicionarNota(id: string, corpo: string): Promise<NotaInterna> {
  const resposta = await requisitar<Dto.ObservacaoView>(caminhos.admin.notaInterna(id), {
    metodo: 'POST',
    corpo: paraRequestNota(corpo),
  })
  return paraNotaInterna(resposta)
}

/** Gera o texto de encaminhamento sem gravar (§7.13, texto puro). */
export async function gerarTextoEncaminhamento(id: string): Promise<string> {
  return requisitarTexto(caminhos.admin.textoEncaminhamento(id))
}

/** Registra um encaminhamento (§7.14); devolve o encaminhamento criado. */
export async function registrarEncaminhamento(
  id: string,
  dados: {
    destino: string
    canal: string
    encaminhadoEm?: string
    protocoloOrgao?: string
    textoSolicitacao?: string
  },
): Promise<Encaminhamento> {
  const resposta = await requisitar<Dto.EncaminhamentoView>(
    caminhos.admin.encaminhamentos(id),
    { metodo: 'POST', corpo: paraRequestEncaminhamento(dados) },
  )
  return paraEncaminhamento(resposta)
}

/** Remove uma foto (§7.7): 204; 503 significa que NÃO foi removida. */
export async function removerFoto(id: string, fotoId: string): Promise<void> {
  await requisitar<void>(caminhos.admin.foto(id, fotoId), { metodo: 'DELETE' })
}
