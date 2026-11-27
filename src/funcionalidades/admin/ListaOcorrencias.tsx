import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Download } from 'lucide-react'
import { exportarCsv, listarOcorrencias } from '../../api/admin'
import { ErroApi } from '../../api/http'
import { Alerta } from '../../componentes/Alerta'
import { AvisoPermissao } from '../../componentes/AvisoPermissao'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { Carregando } from '../../componentes/Carregando'
import { Cartao } from '../../componentes/Cartao'
import { EmblemaPrioridade } from '../../componentes/EmblemaPrioridade'
import { EmblemaStatus } from '../../componentes/EmblemaStatus'
import { GrupoOpcoes, Opcao } from '../../componentes/GrupoOpcoes'
import { useTelaLarga } from '../../componentes/useTelaLarga'
import { niveisPrioridade, situacoes, tiposResiduo } from '../../tipos'
import type {
  FiltroOcorrencia,
  OcorrenciaResumo,
  Pagina,
  Prioridade,
  Situacao,
  TipoResiduo,
} from '../../tipos'
import { baixarArquivo } from '../../util/download'
import { formatarDataHora, formatarNumero } from '../../util/formatacao'
import { formatarProtocolo } from '../../util/protocolo'
import { rotulosPrioridade, rotulosSituacao, rotulosTipoResiduo } from '../../util/rotulos'
import './ListaOcorrencias.css'

/** Rascunho do formulário de filtros (espelho local da URL). */
interface RascunhoFiltro {
  situacao: Situacao | ''
  tipo: TipoResiduo | ''
  prioridade: Prioridade | ''
  coordenadas: 'todas' | 'com' | 'sem'
  de: string
  ate: string
  busca: string
}

const rascunhoVazio: RascunhoFiltro = {
  situacao: '',
  tipo: '',
  prioridade: '',
  coordenadas: 'todas',
  de: '',
  ate: '',
  busca: '',
}

const dataValida = /^\d{4}-\d{2}-\d{2}$/

function enumOuVazio<T extends string>(valor: string | null, lista: readonly T[]): T | '' {
  return valor !== null && (lista as readonly string[]).includes(valor) ? (valor as T) : ''
}

function dataOuVazio(valor: string | null): string {
  return valor !== null && dataValida.test(valor) ? valor : ''
}

/** Parâmetros da URL → rascunho do formulário (valores inválidos são ignorados). */
function paramsParaRascunho(params: URLSearchParams): RascunhoFiltro {
  const coordenadas = params.get('coordenadas')
  return {
    situacao: enumOuVazio(params.get('situacao'), situacoes),
    tipo: enumOuVazio(params.get('tipo'), tiposResiduo),
    prioridade: enumOuVazio(params.get('prioridade'), niveisPrioridade),
    coordenadas: coordenadas === 'com' || coordenadas === 'sem' ? coordenadas : 'todas',
    de: dataOuVazio(params.get('de')),
    ate: dataOuVazio(params.get('ate')),
    busca: (params.get('busca') ?? '').slice(0, 100),
  }
}

/** Parâmetros da URL → filtro interno (`pagina` 0-based; inválidos viram 0). */
function paramsParaFiltro(params: URLSearchParams): FiltroOcorrencia {
  const rascunho = paramsParaRascunho(params)
  const pagina = Number(params.get('pagina'))
  return {
    situacao: rascunho.situacao || undefined,
    tipo: rascunho.tipo || undefined,
    prioridade: rascunho.prioridade || undefined,
    comCoordenadas: rascunho.coordenadas === 'todas' ? undefined : rascunho.coordenadas === 'com',
    de: rascunho.de || undefined,
    ate: rascunho.ate || undefined,
    busca: rascunho.busca || undefined,
    pagina: Number.isInteger(pagina) && pagina > 1 ? pagina - 1 : 0,
    tamanho: 20,
  }
}

/** Rascunho → parâmetros da URL (sem `pagina`: filtrar volta para a página 1). */
function rascunhoParaParams(rascunho: RascunhoFiltro): Record<string, string> {
  const params: Record<string, string> = {}
  if (rascunho.situacao) params.situacao = rascunho.situacao
  if (rascunho.tipo) params.tipo = rascunho.tipo
  if (rascunho.prioridade) params.prioridade = rascunho.prioridade
  if (rascunho.coordenadas !== 'todas') params.coordenadas = rascunho.coordenadas
  if (rascunho.de) params.de = rascunho.de
  if (rascunho.ate) params.ate = rascunho.ate
  const busca = rascunho.busca.trim()
  if (busca) params.busca = busca.slice(0, 100)
  return params
}

/** Endereço + ponto de referência, ou o texto de localização por GPS (§7.7). */
function localDaOcorrencia(item: OcorrenciaResumo): string {
  if (item.endereco) {
    return item.pontoReferencia ? `${item.endereco} — ${item.pontoReferencia}` : item.endereco
  }
  return item.pontoReferencia ?? 'Localização por GPS'
}

interface PropsFormularioFiltros {
  rascunho: RascunhoFiltro
  aoMudar: (parcial: Partial<RascunhoFiltro>) => void
  aoAplicar: () => void
  aoLimpar: () => void
}

/** Formulário de filtros: situação, tipo, prioridade, coordenadas, período e busca. */
function FormularioFiltros({ rascunho, aoMudar, aoAplicar, aoLimpar }: PropsFormularioFiltros) {
  const erroPeriodo =
    rascunho.de !== '' && rascunho.ate !== '' && rascunho.de > rascunho.ate
      ? 'A data final deve ser igual ou posterior à data inicial.'
      : null

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault()
    if (erroPeriodo !== null) return
    aoAplicar()
  }

  return (
    <form className="lista__filtros" onSubmit={aoEnviar} noValidate>
      <Campo id="filtro-situacao" rotulo="Situação">
        {(props) => (
          <select
            {...props}
            value={rascunho.situacao}
            onChange={(evento) => aoMudar({ situacao: evento.target.value as Situacao | '' })}
          >
            <option value="">Todas as situações</option>
            {situacoes.map((valor) => (
              <option key={valor} value={valor}>
                {rotulosSituacao[valor]}
              </option>
            ))}
          </select>
        )}
      </Campo>

      <Campo id="filtro-tipo" rotulo="Tipo de resíduo">
        {(props) => (
          <select
            {...props}
            value={rascunho.tipo}
            onChange={(evento) => aoMudar({ tipo: evento.target.value as TipoResiduo | '' })}
          >
            <option value="">Todos os tipos</option>
            {tiposResiduo.map((valor) => (
              <option key={valor} value={valor}>
                {rotulosTipoResiduo[valor]}
              </option>
            ))}
          </select>
        )}
      </Campo>

      <Campo id="filtro-prioridade" rotulo="Prioridade">
        {(props) => (
          <select
            {...props}
            value={rascunho.prioridade}
            onChange={(evento) => aoMudar({ prioridade: evento.target.value as Prioridade | '' })}
          >
            <option value="">Todas as prioridades</option>
            {niveisPrioridade.map((valor) => (
              <option key={valor} value={valor}>
                {rotulosPrioridade[valor]}
              </option>
            ))}
          </select>
        )}
      </Campo>

      <GrupoOpcoes id="filtro-coordenadas" legenda="Coordenadas" orientacao="linha">
        <Opcao
          nome="filtro-coordenadas"
          valor="todas"
          rotulo="Todas"
          marcado={rascunho.coordenadas === 'todas'}
          aoMudar={() => aoMudar({ coordenadas: 'todas' })}
        />
        <Opcao
          nome="filtro-coordenadas"
          valor="com"
          rotulo="Com"
          marcado={rascunho.coordenadas === 'com'}
          aoMudar={() => aoMudar({ coordenadas: 'com' })}
        />
        <Opcao
          nome="filtro-coordenadas"
          valor="sem"
          rotulo="Sem"
          marcado={rascunho.coordenadas === 'sem'}
          aoMudar={() => aoMudar({ coordenadas: 'sem' })}
        />
      </GrupoOpcoes>

      <Campo id="filtro-de" rotulo="Data inicial">
        {(props) => (
          <input
            {...props}
            type="date"
            value={rascunho.de}
            onChange={(evento) => aoMudar({ de: evento.target.value })}
          />
        )}
      </Campo>

      <Campo id="filtro-ate" rotulo="Data final" erro={erroPeriodo}>
        {(props) => (
          <input
            {...props}
            type="date"
            value={rascunho.ate}
            onChange={(evento) => aoMudar({ ate: evento.target.value })}
          />
        )}
      </Campo>

      <Campo
        id="filtro-busca"
        rotulo="Busca"
        dica="Busca por endereço, ponto de referência ou observações do morador."
      >
        {(props) => (
          <input
            {...props}
            type="search"
            maxLength={100}
            value={rascunho.busca}
            onChange={(evento) => aoMudar({ busca: evento.target.value })}
          />
        )}
      </Campo>

      <div className="lista__filtros-acoes">
        <Botao type="submit">Filtrar</Botao>
        <Botao type="button" variante="contorno" onClick={aoLimpar}>
          Limpar filtros
        </Botao>
      </div>
    </form>
  )
}

/** Lista de ocorrências (§7.7): filtros na URL, tabela/cartões, paginação, CSV. */
export function ListaOcorrencias() {
  const [params, setParams] = useSearchParams()
  const filtroChave = params.toString()
  const filtro = useMemo(() => paramsParaFiltro(new URLSearchParams(filtroChave)), [filtroChave])

  const [resultados, setResultados] = useState<Pagina<OcorrenciaResumo> | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [semPermissao, setSemPermissao] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [tentativa, setTentativa] = useState(0)
  const [exportando, setExportando] = useState(false)
  const [erroExportacao, setErroExportacao] = useState<string | null>(null)
  const telaLarga = useTelaLarga()

  // O rascunho acompanha a URL (inclusive voltar/avançar do navegador)
  // durante a renderização, sem efeito que precise de setState.
  const [rascunho, setRascunho] = useState<RascunhoFiltro>(() =>
    paramsParaRascunho(new URLSearchParams(filtroChave)),
  )
  const [chaveSincronizada, setChaveSincronizada] = useState(filtroChave)
  if (filtroChave !== chaveSincronizada) {
    setChaveSincronizada(filtroChave)
    setRascunho(paramsParaRascunho(new URLSearchParams(filtroChave)))
  }

  useEffect(() => {
    let ativo = true

    listarOcorrencias(filtro)
      .then((pagina) => {
        if (!ativo) return
        setResultados(pagina)
        setErro(null)
        setSemPermissao(null)
      })
      .catch((falha: unknown) => {
        if (!ativo) return
        if (falha instanceof ErroApi && falha.status === 403) {
          setErro(null)
          setSemPermissao(falha.detalhe)
        } else {
          setSemPermissao(null)
          setErro(
            falha instanceof ErroApi ? falha.detalhe : 'Não foi possível carregar os registros.',
          )
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })

    return () => {
      ativo = false
    }
  }, [filtro, tentativa])

  // Todos os "mudanças de estado da busca" partem dos eventos (o efeito só
  // busca): o reset para carregando nunca acontece dentro do efeito. A busca
  // é disparada apenas pela mudança da URL — misturar `tentativa` com
  // `setParams` geraria dois commits e duas requisições.
  function prepararBusca() {
    setCarregando(true)
    setErro(null)
    setSemPermissao(null)
  }

  function aoMudar(parcial: Partial<RascunhoFiltro>) {
    setRascunho((atual) => ({ ...atual, ...parcial }))
  }

  function aoAplicar() {
    const novos = rascunhoParaParams(rascunho)
    // Mesmos filtros que já estão na URL: nada a buscar (evita carregando
    // preso, já que o efeito não reexecutaria).
    if (new URLSearchParams(novos).toString() === filtroChave) return
    prepararBusca()
    setParams(novos)
  }

  function aoLimpar() {
    setRascunho(rascunhoVazio)
    if (filtroChave === '') return
    prepararBusca()
    setParams({})
  }

  function irParaPagina(indice: number) {
    prepararBusca()
    const novos = new URLSearchParams(filtroChave)
    if (indice > 0) {
      novos.set('pagina', String(indice + 1))
    } else {
      novos.delete('pagina')
    }
    setParams(novos)
  }

  // Único uso de `tentativa`: refazer a mesma busca sem mudar a URL.
  function aoTentarDeNovo() {
    prepararBusca()
    setTentativa((atual) => atual + 1)
  }

  async function aoExportar() {
    setExportando(true)
    setErroExportacao(null)
    try {
      const arquivo = await exportarCsv(filtro)
      baixarArquivo(arquivo.conteudo, arquivo.nome)
    } catch (falha: unknown) {
      setErroExportacao(
        falha instanceof ErroApi ? falha.detalhe : 'Não foi possível exportar a planilha.',
      )
    } finally {
      setExportando(false)
    }
  }

  const total = resultados?.totalItens ?? 0
  const indicePagina = filtro.pagina ?? 0

  return (
    <article className="lista" aria-busy={carregando || undefined}>
      <h1>Ocorrências</h1>

      {semPermissao !== null ? (
        <AvisoPermissao detalhe={semPermissao} />
      ) : (
        <>
          <FormularioFiltros
            rascunho={rascunho}
            aoMudar={aoMudar}
            aoAplicar={aoAplicar}
            aoLimpar={aoLimpar}
          />

          <div className="lista__exportacao">
            <Botao
              type="button"
              variante="secundario"
              onClick={aoExportar}
              carregando={exportando}
            >
              <Download size={18} aria-hidden="true" />
              {exportando ? 'Gerando planilha…' : 'Exportar CSV (filtros atuais)'}
            </Botao>
            {erroExportacao !== null && (
              <p className="lista__erro-exportacao" role="alert">
                {erroExportacao}
              </p>
            )}
          </div>

          {carregando ? (
            <Carregando texto="Carregando registros…" />
          ) : erro !== null ? (
            <Alerta tipo="erro">
              {erro}
              <div className="lista__acoes">
                <Botao type="button" onClick={aoTentarDeNovo}>
                  Tentar de novo
                </Botao>
              </div>
            </Alerta>
          ) : (
            resultados !== null && (
              <>
                <p className="lista__total" role="status">
                  {total === 0
                    ? 'Nenhum registro encontrado.'
                    : `${formatarNumero(total)} ${
                        total === 1 ? 'registro encontrado' : 'registros encontrados'
                      }.`}
                </p>

                {total > 0 &&
                  (telaLarga ? (
                    <table className="lista__tabela">
                      <caption>Registros da equipe</caption>
                      <thead>
                        <tr>
                          <th scope="col">Nº do registro</th>
                          <th scope="col">Data</th>
                          <th scope="col">Local</th>
                          <th scope="col">Tipo</th>
                          <th scope="col">Situação</th>
                          <th scope="col">Prioridade</th>
                          <th scope="col">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resultados.itens.map((item) => (
                          <tr key={item.id}>
                            <td>{formatarProtocolo(item.numero)}</td>
                            <td>{formatarDataHora(item.criadoEm)}</td>
                            <td>{localDaOcorrencia(item)}</td>
                            <td>{rotulosTipoResiduo[item.tipoResiduo]}</td>
                            <td>
                              <EmblemaStatus situacao={item.situacao} />
                            </td>
                            <td>
                              <EmblemaPrioridade prioridade={item.prioridade} />
                            </td>
                            <td>
                              <Link
                                to={`/admin/ocorrencias/${item.id}`}
                                aria-label={`Ver detalhes do registro ${formatarProtocolo(
                                  item.numero,
                                )}`}
                              >
                                Ver detalhes
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <ul className="lista__cartoes">
                      {resultados.itens.map((item) => (
                        <li key={item.id}>
                          <Cartao className="lista__cartao">
                            <span className="lista__cartao-cabecalho">
                              <strong>{formatarProtocolo(item.numero)}</strong>
                              <span className="lista__cartao-data">
                                {formatarDataHora(item.criadoEm)}
                              </span>
                            </span>
                            <span>{rotulosTipoResiduo[item.tipoResiduo]}</span>
                            <span>{localDaOcorrencia(item)}</span>
                            <span className="lista__cartao-emblemas">
                              <EmblemaStatus situacao={item.situacao} />
                              <EmblemaPrioridade prioridade={item.prioridade} />
                            </span>
                            <Link
                              to={`/admin/ocorrencias/${item.id}`}
                              aria-label={`Ver detalhes do registro ${formatarProtocolo(
                                item.numero,
                              )}`}
                            >
                              Ver detalhes
                            </Link>
                          </Cartao>
                        </li>
                      ))}
                    </ul>
                  ))}

                {resultados.totalPaginas > 1 && (
                  <nav className="lista__paginacao" aria-label="Paginação">
                    <Botao
                      variante="contorno"
                      type="button"
                      disabled={indicePagina <= 0}
                      onClick={() => irParaPagina(indicePagina - 1)}
                    >
                      Anterior
                    </Botao>
                    <span className="lista__paginacao-atual">
                      Página {indicePagina + 1} de {resultados.totalPaginas}
                    </span>
                    <Botao
                      variante="contorno"
                      type="button"
                      disabled={indicePagina + 1 >= resultados.totalPaginas}
                      onClick={() => irParaPagina(indicePagina + 1)}
                    >
                      Próxima
                    </Botao>
                  </nav>
                )}
              </>
            )
          )}
        </>
      )}
    </article>
  )
}
