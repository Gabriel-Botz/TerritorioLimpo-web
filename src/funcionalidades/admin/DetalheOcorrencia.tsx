import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { buscarDetalhe } from '../../api/detalhe'
import { ErroApi } from '../../api/http'
import { Alerta } from '../../componentes/Alerta'
import { AvisoPermissao } from '../../componentes/AvisoPermissao'
import { Botao } from '../../componentes/Botao'
import { Carregando } from '../../componentes/Carregando'
import { EmblemaPrioridade } from '../../componentes/EmblemaPrioridade'
import { EmblemaStatus } from '../../componentes/EmblemaStatus'
import type { Ocorrencia } from '../../tipos'
import { formatarCoordenada, formatarDataHora, formatarNumero } from '../../util/formatacao'
import { formatarProtocolo } from '../../util/protocolo'
import {
  rotulosAcesso,
  rotulosDrenagem,
  rotulosOrigemLocalizacao,
  rotulosSituacao,
  rotulosTipoResiduo,
  rotulosVolume,
} from '../../util/rotulos'
import { AcoesRegistro } from './AcoesRegistro'
import './DetalheOcorrencia.css'

/** Seções da página, com navegação por âncoras no topo (§7.8). */
const secoes = [
  { id: 'detalhe-resumo', rotulo: 'Resumo' },
  { id: 'detalhe-fotos', rotulo: 'Fotos' },
  { id: 'detalhe-historico', rotulo: 'Histórico' },
  { id: 'detalhe-encaminhamentos', rotulo: 'Encaminhamentos' },
  { id: 'detalhe-notas', rotulo: 'Notas internas' },
] as const

/** Falha de carregamento: status 0 = rede/indisponibilidade. */
interface FalhaCarregamento {
  status: number
  detalhe: string
}

/** Item da lista de definição do resumo. */
function par(rotulo: string, valor: ReactNode) {
  return (
    <div>
      <dt>{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  )
}

/** Resumo (§7.8.1): dados de leitura + localização + prioridade + resolução. */
function secaoResumo(ocorrencia: Ocorrencia) {
  const { latitude, longitude, precisaoMetros } = ocorrencia
  const temCoordenadas = latitude !== null && longitude !== null
  const areaTexto =
    ocorrencia.areaVulneravel === null
      ? 'Não verificado'
      : ocorrencia.areaVulneravel
        ? 'Sim'
        : 'Não'

  return (
    <>
      <dl className="detalhe__resumo">
        {par('Data do registro', formatarDataHora(ocorrencia.criadoEm))}
        {par('Tipo de resíduo', rotulosTipoResiduo[ocorrencia.tipoResiduo])}
        {par('Volume aproximado', rotulosVolume[ocorrencia.volume])}
        {par('Acesso para o caminhão', rotulosAcesso[ocorrencia.acesso])}
        {par('Bueiro entupido ou água acumulada', rotulosDrenagem[ocorrencia.drenagem])}
        {par(
          'Observações do morador',
          ocorrencia.observacoesMorador ?? 'Nenhuma observação informada.',
        )}
        {par('Endereço', ocorrencia.endereco ?? 'Não informado.')}
        {par('Ponto de referência', ocorrencia.pontoReferencia ?? 'Não informado.')}
        {par(
          'Coordenadas',
          temCoordenadas ? (
            <>
              <span>
                {formatarCoordenada(latitude as number)}, {formatarCoordenada(longitude as number)}
              </span>
              {precisaoMetros !== null && (
                <span className="detalhe__nota">
                  {' '}
                  Precisão aproximada de {formatarNumero(precisaoMetros)} m.
                </span>
              )}
              <br />
              <a
                href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir no mapa (nova aba)
              </a>
            </>
          ) : (
            'Sem coordenadas informadas.'
          ),
        )}
        {par('Origem da localização', rotulosOrigemLocalizacao[ocorrencia.origemLocalizacao])}
        {par(
          'Prioridade',
          <>
            <EmblemaPrioridade prioridade={ocorrencia.prioridade} />
            {ocorrencia.motivosPrioridade.length > 0 && (
              <ul className="detalhe__motivos">
                {ocorrencia.motivosPrioridade.map((motivo) => (
                  <li key={motivo.codigo}>{motivo.rotulo}</li>
                ))}
              </ul>
            )}
            {ocorrencia.prioridadeDefinidaManualmente && (
              <p className="detalhe__nota">
                Prioridade definida manualmente pela equipe
                {ocorrencia.motivoPrioridadeManual
                  ? `: ${ocorrencia.motivoPrioridadeManual}`
                  : '.'}
              </p>
            )}
          </>,
        )}
        {par('Área vulnerável verificada', areaTexto)}
        {ocorrencia.resolvidoEm !== null &&
          par('Resolvida em', formatarDataHora(ocorrencia.resolvidoEm))}
        {ocorrencia.observacaoResolucao !== null &&
          ocorrencia.observacaoResolucao !== '' &&
          par('Observação da resolução', ocorrencia.observacaoResolucao)}
      </dl>
    </>
  )
}

/** Fotos (§7.8.2) — leitura; remoção entra no próximo bloco. */
function secaoFotos(ocorrencia: Ocorrencia, protocolo: string) {
  if (ocorrencia.fotos.length === 0) {
    return <p className="detalhe__vazio">Nenhuma foto neste registro.</p>
  }
  return (
    <ul className="detalhe__fotos">
      {ocorrencia.fotos.map((foto, indice) => (
        <li key={foto.id} className="detalhe__foto">
          {foto.url === null ? (
            <p className="detalhe__vazio">Foto indisponível no momento</p>
          ) : (
            <img src={foto.url} alt={`Foto ${indice + 1} do registro ${protocolo}`} />
          )}
        </li>
      ))}
    </ul>
  )
}

/** Histórico (§7.8.3): ordem cronológica, autor como "Equipe". */
function secaoHistorico(ocorrencia: Ocorrencia) {
  if (ocorrencia.historico.length === 0) {
    return <p className="detalhe__vazio">Nenhuma alteração registrada.</p>
  }
  return (
    <ol className="detalhe__historico">
      {ocorrencia.historico.map((item, indice) => (
        <li key={`${item.em}-${indice}`}>
          <p className="detalhe__evento">
            <strong>
              {item.situacaoAnterior === null
                ? 'Registro criado'
                : `de ${rotulosSituacao[item.situacaoAnterior]} para ${rotulosSituacao[item.situacaoNova]}`}
            </strong>
            <time dateTime={item.em}>{formatarDataHora(item.em)}</time>
          </p>
          {item.observacao !== null && item.observacao !== '' && (
            <p className="detalhe__evento-observacao">{item.observacao}</p>
          )}
          {item.situacaoAnterior !== null && (
            <p className="detalhe__evento-autor">Alterado por: Equipe</p>
          )}
        </li>
      ))}
    </ol>
  )
}

/** Encaminhamentos (§7.8.4) — leitura (mais recente primeiro). */
function secaoEncaminhamentos(ocorrencia: Ocorrencia) {
  if (ocorrencia.encaminhamentos.length === 0) {
    return <p className="detalhe__vazio">Nenhum encaminhamento registrado.</p>
  }
  return (
    <ol className="detalhe__lista-simples">
      {ocorrencia.encaminhamentos.map((encaminhamento) => (
        <li key={encaminhamento.id}>
          <p className="detalhe__evento">
            <strong>{encaminhamento.destino}</strong>
            <span>{encaminhamento.canal}</span>
            <time dateTime={encaminhamento.encaminhadoEm}>
              {formatarDataHora(encaminhamento.encaminhadoEm)}
            </time>
          </p>
          {encaminhamento.protocoloOrgao !== null && (
            <p className="detalhe__evento-observacao">
              Protocolo do órgão: {encaminhamento.protocoloOrgao}
            </p>
          )}
          <p className="detalhe__texto">{encaminhamento.textoSolicitacao}</p>
        </li>
      ))}
    </ol>
  )
}

/** Notas internas (§7.8.5) — leitura; formulário entra no próximo bloco. */
function secaoNotas(ocorrencia: Ocorrencia) {
  if (ocorrencia.notasInternas.length === 0) {
    return <p className="detalhe__vazio">Nenhuma nota interna.</p>
  }
  return (
    <ol className="detalhe__lista-simples">
      {ocorrencia.notasInternas.map((nota) => (
        <li key={nota.id}>
          <p className="detalhe__evento-observacao">{nota.corpo}</p>
          <p className="detalhe__evento-autor">
            <time dateTime={nota.criadoEm}>{formatarDataHora(nota.criadoEm)}</time> · Equipe
          </p>
        </li>
      ))}
    </ol>
  )
}

/** Detalhe da ocorrência (§7.8): uma página com seções e ações da equipe. */
export function DetalheOcorrencia() {
  const { id } = useParams()
  const [ocorrencia, setOcorrencia] = useState<Ocorrencia | null>(null)
  const [falha, setFalha] = useState<FalhaCarregamento | null>(null)
  const [tentativa, setTentativa] = useState(0)

  // O reset para "carregando" (ocorrência e falha zeradas) acontece no evento
  // do botão, não no efeito (react-hooks/set-state-in-effect); o efeito só busca.
  function aoTentarDeNovo() {
    setOcorrencia(null)
    setFalha(null)
    setTentativa((atual) => atual + 1)
  }

  useEffect(() => {
    let ativo = true

    buscarDetalhe(id ?? '')
      .then((dados) => {
        if (!ativo) return
        setOcorrencia(dados)
        setFalha(null)
      })
      .catch((erro: unknown) => {
        if (!ativo) return
        setOcorrencia(null)
        setFalha(
          erro instanceof ErroApi
            ? { status: erro.status, detalhe: erro.detalhe }
            : { status: 0, detalhe: 'Não foi possível carregar o registro. Tente novamente.' },
        )
      })

    return () => {
      ativo = false
    }
  }, [id, tentativa])

  if (falha !== null && falha.status === 404) {
    return (
      <article className="detalhe">
        <h1>Registro não encontrado</h1>
        <p>{falha.detalhe}</p>
        <p>
          <Link to="/admin/ocorrencias">Voltar para a lista de ocorrências</Link>
        </p>
      </article>
    )
  }

  if (falha !== null && falha.status === 403) {
    return (
      <article className="detalhe">
        <h1>Ocorrência</h1>
        <AvisoPermissao detalhe={falha.detalhe} />
      </article>
    )
  }

  if (falha !== null) {
    return (
      <article className="detalhe">
        <h1>Ocorrência</h1>
        <Alerta tipo="erro">{falha.detalhe}</Alerta>
        <div className="detalhe__acoes">
          <Botao type="button" onClick={aoTentarDeNovo}>
            Tentar de novo
          </Botao>
        </div>
      </article>
    )
  }

  if (ocorrencia === null) {
    return (
      <article className="detalhe" aria-busy="true">
        <h1>Ocorrência</h1>
        <Carregando texto="Carregando o registro…" />
      </article>
    )
  }

  const protocolo = formatarProtocolo(ocorrencia.numero)

  return (
    <article className="detalhe">
      <header className="detalhe__cabecalho">
        <h1>{protocolo}</h1>
        <div className="detalhe__emblemas">
          <EmblemaStatus situacao={ocorrencia.situacao} />
          <EmblemaPrioridade prioridade={ocorrencia.prioridade} />
        </div>
      </header>

      <nav aria-label="Seções do registro" className="detalhe__nav">
        <ul>
          {secoes.map((secao) => (
            <li key={secao.id}>
              <a href={`#${secao.id}`}>{secao.rotulo}</a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="detalhe-resumo" aria-labelledby="detalhe-resumo-titulo">
        <h2 id="detalhe-resumo-titulo">Resumo</h2>
        {secaoResumo(ocorrencia)}
        <AcoesRegistro ocorrencia={ocorrencia} aoAtualizar={setOcorrencia} />
      </section>

      <section id="detalhe-fotos" aria-labelledby="detalhe-fotos-titulo">
        <h2 id="detalhe-fotos-titulo">Fotos</h2>
        {secaoFotos(ocorrencia, protocolo)}
      </section>

      <section id="detalhe-historico" aria-labelledby="detalhe-historico-titulo">
        <h2 id="detalhe-historico-titulo">Histórico</h2>
        {secaoHistorico(ocorrencia)}
      </section>

      <section id="detalhe-encaminhamentos" aria-labelledby="detalhe-encaminhamentos-titulo">
        <h2 id="detalhe-encaminhamentos-titulo">Encaminhamentos</h2>
        {secaoEncaminhamentos(ocorrencia)}
      </section>

      <section id="detalhe-notas" aria-labelledby="detalhe-notas-titulo">
        <h2 id="detalhe-notas-titulo">Notas internas</h2>
        <p className="detalhe__nota-fixa">Visível apenas para a equipe.</p>
        {secaoNotas(ocorrencia)}
      </section>
    </article>
  )
}
