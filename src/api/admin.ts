/*
 * Leituras do painel e da lista administrativa (API-FRONT §7.4, §7.15,
 * §7.16). A query string é montada aqui com os nomes do contrato; os
 * modelos internos permanecem em português.
 */

import type { FiltroOcorrencia, Indicadores, OcorrenciaResumo, Pagina } from '../tipos'
import type * as Dto from './dto'
import { caminhos } from './caminhos'
import { requisitar, requisitarArquivo } from './http'
import {
  paraIndicadores,
  paraPagina,
  paraQueryFiltro,
  paraRequestFiltro,
  paraResumoOcorrencia,
} from './mapeadores'

/** Indicadores agregados do painel (§7.16). */
export async function buscarIndicadores(): Promise<Indicadores> {
  const resposta = await requisitar<Dto.Indicadores>(caminhos.admin.indicadores)
  return paraIndicadores(resposta)
}

/** Lista paginada com filtros (§7.4). */
export async function listarOcorrencias(
  filtro: FiltroOcorrencia,
): Promise<Pagina<OcorrenciaResumo>> {
  const query = paraQueryFiltro(paraRequestFiltro(filtro))
  const resposta = await requisitar<Dto.Pagina<Dto.AdminOcorrenciaListItem>>(
    query ? `${caminhos.admin.listaOcorrencias}?${query}` : caminhos.admin.listaOcorrencias,
  )
  return paraPagina(resposta, paraResumoOcorrencia)
}

/** Baixa o CSV com os mesmos filtros da lista, sem paginação (§7.15). */
export async function exportarCsv(
  filtro: FiltroOcorrencia,
): Promise<{ conteudo: Blob; nome: string }> {
  const semPaginacao: FiltroOcorrencia = { ...filtro, pagina: undefined, tamanho: undefined }
  const query = paraQueryFiltro(paraRequestFiltro(semPaginacao))
  const arquivo = await requisitarArquivo(
    query ? `${caminhos.admin.exportarCsv}?${query}` : caminhos.admin.exportarCsv,
  )
  // Nome do Content-Disposition; fallback exigido pelo §7.7.
  return { conteudo: arquivo.conteudo, nome: arquivo.nomeArquivo ?? 'ocorrencias.csv' }
}
