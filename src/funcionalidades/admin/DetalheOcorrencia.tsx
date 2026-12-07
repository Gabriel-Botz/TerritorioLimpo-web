import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  adicionarNota,
  buscarDetalhe,
  gerarTextoEncaminhamento,
  registrarEncaminhamento,
  removerFoto,
} from '../../api/detalhe'
import { ErroApi } from '../../api/http'
import { Alerta } from '../../componentes/Alerta'
import { AvisoPermissao } from '../../componentes/AvisoPermissao'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { Carregando } from '../../componentes/Carregando'
import { Dialogo } from '../../componentes/Dialogo'
import { EmblemaPrioridade } from '../../componentes/EmblemaPrioridade'
import { EmblemaStatus } from '../../componentes/EmblemaStatus'
import type { FotoOcorrencia, Ocorrencia } from '../../tipos'
import { formatarCoordenada, formatarDataHora, formatarNumero } from '../../util/formatacao'
import { mensagemDaFalha } from '../../util/erros'
import { LIMITES_DETALHE } from '../../util/limitesDetalhe'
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

interface PropsSecao {
  ocorrencia: Ocorrencia
  /** Substitui o estado local pelo dado atualizado (sem novo fetch). */
  aoAtualizar: (nova: Ocorrencia) => void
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
              {ocorrencia.motivoPrioridadeManual ? `: ${ocorrencia.motivoPrioridadeManual}` : '.'}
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
  )
}

/** 503 (§7.7): a foto NÃO foi removida — mensagem fixa de nova tentativa. */
function mensagemDaRemocao(falha: unknown): string {
  if (falha instanceof ErroApi && falha.status !== 503) return falha.detalhe
  return 'Não foi possível remover a foto. Tente novamente.'
}

/** Fotos (§7.8.2): grade, indisponível, falha de carga e remoção com diálogo. */
function SecaoFotos({
  ocorrencia,
  aoAtualizar,
  aoFalharImagem,
  protocolo,
}: PropsSecao & {
  aoFalharImagem: (fotoId: string) => void
  protocolo: string
}) {
  const [fotoParaRemover, setFotoParaRemover] = useState<FotoOcorrencia | null>(null)
  const [falha, setFalha] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const removendo = useRef(false)

  function aoFecharDialogo() {
    setFotoParaRemover(null)
    setFalha(null)
  }

  async function aoConfirmarRemocao() {
    const foto = fotoParaRemover
    if (foto === null || removendo.current) return
    removendo.current = true
    setFalha(null)
    try {
      await removerFoto(ocorrencia.id, foto.id)
      aoAtualizar({ ...ocorrencia, fotos: ocorrencia.fotos.filter((item) => item.id !== foto.id) })
      setSucesso('Foto removida.')
      setFotoParaRemover(null)
    } catch (falhaErro: unknown) {
      setFalha(mensagemDaRemocao(falhaErro))
      setFotoParaRemover(null)
    } finally {
      removendo.current = false
    }
  }

  return (
    <>
      {falha !== null && <Alerta tipo="erro">{falha}</Alerta>}
      {sucesso !== null && <Alerta tipo="sucesso">{sucesso}</Alerta>}
      {ocorrencia.fotos.length === 0 ? (
        <p className="detalhe__vazio">Nenhuma foto neste registro.</p>
      ) : (
        <ul className="detalhe__fotos">
          {ocorrencia.fotos.map((foto, indice) => (
            <li key={foto.id} className="detalhe__foto">
              {foto.url === null ? (
                <p className="detalhe__vazio">Foto indisponível no momento</p>
              ) : (
                <img
                  src={foto.url}
                  alt={`Foto ${indice + 1} do registro ${protocolo}`}
                  onError={() => aoFalharImagem(foto.id)}
                />
              )}
              <Botao
                variante="contorno"
                type="button"
                className="detalhe__foto-acao"
                onClick={() => {
                  setSucesso(null)
                  setFotoParaRemover(foto)
                }}
              >
                Remover foto {indice + 1}
              </Botao>
            </li>
          ))}
        </ul>
      )}

      <Dialogo
        aberto={fotoParaRemover !== null}
        aoFechar={aoFecharDialogo}
        aoConfirmar={aoConfirmarRemocao}
        titulo="Remover foto"
        textoConfirmar="Remover"
        perigo
      >
        <p>
          A foto será removida permanentemente do registro {protocolo}. Esta ação não pode ser
          desfeita.
        </p>
      </Dialogo>
    </>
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

/** Encaminhamentos (§7.8.4): lista, gerar/copiar texto e registro. */
function SecaoEncaminhamentos({ ocorrencia, aoAtualizar }: PropsSecao) {
  const [textoGerado, setTextoGerado] = useState<string | null>(null)
  const [gerando, setGerando] = useState(false)
  const [falhaGeracao, setFalhaGeracao] = useState<string | null>(null)
  const [falhaCopia, setFalhaCopia] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const areaGerada = useRef<HTMLTextAreaElement>(null)

  const [destino, setDestino] = useState('')
  const [canal, setCanal] = useState('')
  const [dataHora, setDataHora] = useState('')
  const [protocoloOrgao, setProtocoloOrgao] = useState('')
  const [texto, setTexto] = useState('')
  const [usarGerado, setUsarGerado] = useState(true)
  const [erros, setErros] = useState<{
    destino?: string
    canal?: string
    protocolo?: string
    texto?: string
  }>({})
  const [falha, setFalha] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function aoGerar() {
    setGerando(true)
    setFalhaGeracao(null)
    setCopiado(false)
    gerarTextoEncaminhamento(ocorrencia.id)
      .then((gerado) => setTextoGerado(gerado))
      .catch((falhaErro: unknown) => {
        setFalhaGeracao(
          mensagemDaFalha(falhaErro, 'Não foi possível gerar o texto. Tente novamente.'),
        )
      })
      .finally(() => setGerando(false))
  }

  async function aoCopiar() {
    if (textoGerado === null) return
    setFalhaCopia(null)
    setCopiado(false)
    try {
      await navigator.clipboard.writeText(textoGerado)
      setCopiado(true)
    } catch {
      // Alternativa acessível: seleciona o texto para cópia manual.
      areaGerada.current?.select()
      setFalhaCopia(
        'Não foi possível copiar automaticamente. O texto foi selecionado: use a cópia do seu navegador.',
      )
    }
  }

  function aoRegistrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setFalha(null)
    setSucesso(null)

    const destinoLimpo = destino.trim()
    const canalLimpo = canal.trim()
    const protocoloLimpo = protocoloOrgao.trim()
    const textoFinal = usarGerado ? (textoGerado ?? '') : texto.trim()

    const novosErros: typeof erros = {}
    if (destinoLimpo === '') {
      novosErros.destino = 'Informe o destino do encaminhamento.'
    } else if (destinoLimpo.length > LIMITES_DETALHE.destino) {
      novosErros.destino = `O destino pode ter no máximo ${LIMITES_DETALHE.destino} caracteres.`
    }
    if (canalLimpo === '') {
      novosErros.canal = 'Informe o canal utilizado.'
    } else if (canalLimpo.length > LIMITES_DETALHE.canal) {
      novosErros.canal = `O canal pode ter no máximo ${LIMITES_DETALHE.canal} caracteres.`
    }
    if (protocoloLimpo.length > LIMITES_DETALHE.protocolo) {
      novosErros.protocolo = `O protocolo pode ter no máximo ${LIMITES_DETALHE.protocolo} caracteres.`
    }
    if (!usarGerado && texto.length > LIMITES_DETALHE.texto) {
      novosErros.texto = `O texto pode ter no máximo ${LIMITES_DETALHE.texto} caracteres.`
    }

    setErros(novosErros)
    if (Object.keys(novosErros).length > 0) return

    const dataConvertida = dataHora === '' ? null : new Date(dataHora)
    setEnviando(true)
    registrarEncaminhamento(ocorrencia.id, {
      destino: destinoLimpo,
      canal: canalLimpo,
      encaminhadoEm:
        dataConvertida !== null && !Number.isNaN(dataConvertida.getTime())
          ? dataConvertida.toISOString()
          : undefined,
      protocoloOrgao: protocoloLimpo || undefined,
      textoSolicitacao: textoFinal || undefined,
    })
      .then((novo) => {
        aoAtualizar({
          ...ocorrencia,
          encaminhamentos: [novo, ...ocorrencia.encaminhamentos],
        })
        setSucesso(
          'Encaminhamento registrado. Registrar o encaminhamento não muda a situação. Atualize a situação se for o caso.',
        )
        setDestino('')
        setCanal('')
        setDataHora('')
        setProtocoloOrgao('')
        if (!usarGerado) setTexto('')
      })
      .catch((falhaErro: unknown) => {
        setFalha(
          mensagemDaFalha(
            falhaErro,
            'Não foi possível registrar o encaminhamento. Tente novamente.',
          ),
        )
      })
      .finally(() => setEnviando(false))
  }

  const textoVisivel = usarGerado ? (textoGerado ?? '') : texto

  return (
    <>
      {ocorrencia.encaminhamentos.length === 0 ? (
        <p className="detalhe__vazio">Nenhum encaminhamento registrado.</p>
      ) : (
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
      )}

      <h3>Gerar texto de encaminhamento</h3>
      <div className="detalhe-acao">
        <div>
          <Botao type="button" onClick={aoGerar} carregando={gerando}>
            {gerando ? 'Gerando texto…' : 'Gerar texto'}
          </Botao>
        </div>
        {falhaGeracao !== null && <Alerta tipo="erro">{falhaGeracao}</Alerta>}
        {textoGerado !== null && (
          <>
            <Campo
              id="detalhe-texto-gerado"
              rotulo="Texto gerado pelo sistema"
              dica="Somente leitura: use Copiar ou selecione o texto."
            >
              {(props) => (
                <textarea
                  {...props}
                  ref={areaGerada}
                  readOnly
                  rows={8}
                  value={textoGerado}
                />
              )}
            </Campo>
            <div className="detalhe__acoes-linha">
              <Botao type="button" variante="secundario" onClick={aoCopiar}>
                Copiar
              </Botao>
            </div>
            {copiado && <Alerta tipo="sucesso">Texto copiado.</Alerta>}
            {falhaCopia !== null && <Alerta tipo="aviso">{falhaCopia}</Alerta>}
          </>
        )}
      </div>

      <h3>Registrar encaminhamento</h3>
      <form className="detalhe-acao" onSubmit={aoRegistrar} noValidate>
        <Campo
          id="detalhe-encaminhamento-destino"
          rotulo="Destino"
          obrigatorio
          erro={erros.destino ?? null}
          dica="Serviço municipal ou órgão responsável."
        >
          {(props) => (
            <input
              {...props}
              type="text"
              value={destino}
              onChange={(evento) => setDestino(evento.target.value)}
            />
          )}
        </Campo>

        <Campo
          id="detalhe-encaminhamento-canal"
          rotulo="Canal"
          obrigatorio
          erro={erros.canal ?? null}
          dica="Como o encaminhamento foi feito: telefone, e-mail, aplicativo."
        >
          {(props) => (
            <input
              {...props}
              type="text"
              value={canal}
              onChange={(evento) => setCanal(evento.target.value)}
            />
          )}
        </Campo>

        <Campo
          id="detalhe-encaminhamento-data"
          rotulo="Data e hora do encaminhamento"
          opcional
        >
          {(props) => (
            <input
              {...props}
              type="datetime-local"
              value={dataHora}
              onChange={(evento) => setDataHora(evento.target.value)}
            />
          )}
        </Campo>

        <Campo
          id="detalhe-encaminhamento-protocolo"
          rotulo="Protocolo do órgão"
          opcional
          erro={erros.protocolo ?? null}
          dica={`${protocoloOrgao.length} de ${LIMITES_DETALHE.protocolo} caracteres.`}
        >
          {(props) => (
            <input
              {...props}
              type="text"
              value={protocoloOrgao}
              onChange={(evento) => setProtocoloOrgao(evento.target.value)}
            />
          )}
        </Campo>

        <label className="detalhe__checkbox">
          <input
            type="checkbox"
            checked={usarGerado}
            onChange={(evento) => {
              if (!evento.target.checked) setTexto(textoGerado ?? '')
              setUsarGerado(evento.target.checked)
            }}
          />
          <span>Usar o texto gerado pelo sistema</span>
        </label>

        <Campo
          id="detalhe-encaminhamento-texto"
          rotulo="Texto da solicitação"
          opcional
          erro={erros.texto ?? null}
          dica={
            usarGerado && textoGerado === null
              ? 'O sistema gera o texto automaticamente ao registrar, se você não gerar um.'
              : `${textoVisivel.length} de ${LIMITES_DETALHE.texto} caracteres.`
          }
        >
          {(props) => (
            <textarea
              {...props}
              rows={6}
              readOnly={usarGerado}
              value={textoVisivel}
              onChange={(evento) => setTexto(evento.target.value)}
            />
          )}
        </Campo>

        {falha !== null && <Alerta tipo="erro">{falha}</Alerta>}
        {sucesso !== null && <Alerta tipo="sucesso">{sucesso}</Alerta>}

        <div>
          <Botao type="submit" carregando={enviando}>
            Registrar encaminhamento
          </Botao>
        </div>
      </form>
    </>
  )
}

/** Notas internas (§7.8.5): lista cronológica e nova nota. */
function SecaoNotas({ ocorrencia, aoAtualizar }: PropsSecao) {
  const [corpo, setCorpo] = useState('')
  const [erros, setErros] = useState<{ corpo?: string }>({})
  const [falha, setFalha] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setFalha(null)
    setSucesso(null)

    const corpoLimpo = corpo.trim()
    if (corpoLimpo === '') {
      setErros({ corpo: 'Escreva o texto da nota.' })
      return
    }
    if (corpo.length > LIMITES_DETALHE.nota) {
      setErros({ corpo: `A nota pode ter no máximo ${LIMITES_DETALHE.nota} caracteres.` })
      return
    }

    setErros({})
    setEnviando(true)
    adicionarNota(ocorrencia.id, corpoLimpo)
      .then((nota) => {
        aoAtualizar({ ...ocorrencia, notasInternas: [...ocorrencia.notasInternas, nota] })
        setSucesso('Nota adicionada.')
        setCorpo('')
      })
      .catch((falhaErro: unknown) => {
        setFalha(mensagemDaFalha(falhaErro, 'Não foi possível adicionar a nota. Tente novamente.'))
      })
      .finally(() => setEnviando(false))
  }

  return (
    <>
      {ocorrencia.notasInternas.length === 0 ? (
        <p className="detalhe__vazio">Nenhuma nota interna.</p>
      ) : (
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
      )}

      <h3>Nova nota</h3>
      <form className="detalhe-acao" onSubmit={aoEnviar} noValidate>
        <Campo
          id="detalhe-nota-corpo"
          rotulo="Nota interna"
          obrigatorio
          erro={erros.corpo ?? null}
          dica={`${corpo.length} de ${LIMITES_DETALHE.nota} caracteres. Visível apenas para a equipe.`}
        >
          {(props) => (
            <textarea
              {...props}
              rows={3}
              value={corpo}
              onChange={(evento) => setCorpo(evento.target.value)}
            />
          )}
        </Campo>

        {falha !== null && <Alerta tipo="erro">{falha}</Alerta>}
        {sucesso !== null && <Alerta tipo="sucesso">{sucesso}</Alerta>}

        <div>
          <Botao type="submit" carregando={enviando}>
            Adicionar nota
          </Botao>
        </div>
      </form>
    </>
  )
}

/** Detalhe da ocorrência (§7.8): uma página com seções e ações da equipe. */
export function DetalheOcorrencia() {
  const { id } = useParams()
  const [ocorrencia, setOcorrencia] = useState<Ocorrencia | null>(null)
  const [falha, setFalha] = useState<FalhaCarregamento | null>(null)
  const [tentativa, setTentativa] = useState(0)
  // Fotos com falha de carga: busca o detalhe uma única vez por imagem (§7.8.2).
  const imagensComFalha = useRef(new Set<string>())

  // O reset para "carregando" (ocorrência e falha zeradas) acontece no evento
  // do botão, não no efeito (react-hooks/set-state-in-effect); o efeito só busca.
  function aoTentarDeNovo() {
    setOcorrencia(null)
    setFalha(null)
    setTentativa((atual) => atual + 1)
  }

  function aoFalharImagem(fotoId: string) {
    if (imagensComFalha.current.has(fotoId)) return
    imagensComFalha.current.add(fotoId)
    aoTentarDeNovo()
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
        <SecaoFotos
          ocorrencia={ocorrencia}
          aoAtualizar={setOcorrencia}
          aoFalharImagem={aoFalharImagem}
          protocolo={protocolo}
        />
      </section>

      <section id="detalhe-historico" aria-labelledby="detalhe-historico-titulo">
        <h2 id="detalhe-historico-titulo">Histórico</h2>
        {secaoHistorico(ocorrencia)}
      </section>

      <section id="detalhe-encaminhamentos" aria-labelledby="detalhe-encaminhamentos-titulo">
        <h2 id="detalhe-encaminhamentos-titulo">Encaminhamentos</h2>
        <SecaoEncaminhamentos ocorrencia={ocorrencia} aoAtualizar={setOcorrencia} />
      </section>

      <section id="detalhe-notas" aria-labelledby="detalhe-notas-titulo">
        <h2 id="detalhe-notas-titulo">Notas internas</h2>
        <p className="detalhe__nota-fixa">Visível apenas para a equipe.</p>
        <SecaoNotas ocorrencia={ocorrencia} aoAtualizar={setOcorrencia} />
      </section>
    </article>
  )
}
