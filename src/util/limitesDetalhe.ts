/*
 * Limites de texto das ações do detalhe (API-FRONT §7.8–§7.14).
 * Validação no cliente espelhando a API; o servidor continua sendo a autoridade.
 */

export const LIMITES_DETALHE = {
  /** `observacao` do PATCH de situação. */
  observacao: 2000,
  /** `reason` do PATCH de prioridade. */
  motivo: 500,
  /** `destination` do POST de encaminhamento. */
  destino: 200,
  /** `channel` do POST de encaminhamento. */
  canal: 100,
  /** `protocolNumber` do POST de encaminhamento. */
  protocolo: 100,
  /** `requestText` do POST de encaminhamento. */
  texto: 8000,
  /** `body` do POST de nota interna. */
  nota: 2000,
} as const
