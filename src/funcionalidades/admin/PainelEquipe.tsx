import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Check, Inbox, Search, Send } from 'lucide-react'
import { buscarIndicadores, listarOcorrencias } from '../../api/admin'
import { ErroApi } from '../../api/http'
import { Alerta } from '../../componentes/Alerta'
import { AvisoPermissao } from '../../componentes/AvisoPermissao'
import { Botao } from '../../componentes/Botao'
import { Cartao } from '../../componentes/Cartao'
import { Carregando } from '../../componentes/Carregando'
import { EmblemaStatus } from '../../componentes/EmblemaStatus'
import type { Indicadores, OcorrenciaResumo } from '../../tipos'
import { formatarDataHora, formatarNumero } from '../../util/formatacao'
import { formatarProtocolo } from '../../util/protocolo'
import './PainelEquipe.css'

/** Os quatro cartões principais (§7.6). */
const cartoes = [
  { chave: 'totalRegistros', rotulo: 'Total de registros', icone: Inbox, tom: 'total' },
  { chave: 'emAnalise', rotulo: 'Em análise', icone: Search, tom: 'analise' },
  { chave: 'emAndamento', rotulo: 'Em andamento', icone: Send, tom: 'andamento' },
  { chave: 'resolvidas', rotulo: 'Resolvidas', icone: Check, tom: 'resolvidas' },
] as const

/** "Outros indicadores" (§7.6), na ordem do prompt. */
const outrosIndicadores = [
  { chave: 'recebidas', rotulo: 'Recebidas' },
  { chave: 'pendentesAnalise', rotulo: 'Pendentes de análise' },
  { chave: 'prioridadeAltaPendente', rotulo: 'Prioridade alta pendente' },
  { chave: 'naoSolucionadas', rotulo: 'Não solucionadas' },
  { chave: 'totalEncaminhamentos', rotulo: 'Encaminhamentos' },
  { chave: 'encaminhamentosComProtocolo', rotulo: 'Encaminhamentos com protocolo' },
  { chave: 'ocorrenciasComEncaminhamento', rotulo: 'Ocorrências com encaminhamento' },
] as const

interface EstadoPainel {
  indicadores: Indicadores
  ultimas: OcorrenciaResumo[]
}

/** Painel da equipe (§7.6): indicadores, outros indicadores e últimas 5. */
export function PainelEquipe() {
  const [dados, setDados] = useState<EstadoPainel | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [semPermissao, setSemPermissao] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [tentativa, setTentativa] = useState(0)

  // O reset para "carregando" acontece no evento do botão (não no efeito,
  // para respeitar react-hooks/set-state-in-effect); o efeito só busca.
  function aoTentarDeNovo() {
    setDados(null)
    setErro(null)
    setSemPermissao(null)
    setCarregando(true)
    setTentativa((atual) => atual + 1)
  }

  useEffect(() => {
    let ativo = true

    Promise.all([buscarIndicadores(), listarOcorrencias({ tamanho: 5 })])
      .then(([indicadores, pagina]) => {
        if (ativo) setDados({ indicadores, ultimas: pagina.itens })
      })
      .catch((falha: unknown) => {
        if (!ativo) return
        if (falha instanceof ErroApi && falha.status === 403) {
          setSemPermissao(falha.detalhe)
        } else {
          setErro(falha instanceof ErroApi ? falha.detalhe : 'Não foi possível carregar o painel.')
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })

    return () => {
      ativo = false
    }
  }, [tentativa])

  const cabecalho = (
    <>
      <h1>Painel da equipe</h1>
      <p className="painel__subtitulo">Acompanhe os registros e o andamento das solicitações.</p>
    </>
  )

  if (semPermissao !== null) {
    return (
      <article className="painel">
        {cabecalho}
        <AvisoPermissao detalhe={semPermissao} />
      </article>
    )
  }

  let conteudo: ReactNode = null
  if (carregando) {
    conteudo = <Carregando texto="Carregando o painel…" />
  } else if (erro !== null) {
    conteudo = (
      <Alerta tipo="erro">
        {erro}
        <div className="painel__acoes">
          <Botao type="button" onClick={aoTentarDeNovo}>
            Tentar de novo
          </Botao>
        </div>
      </Alerta>
    )
  } else if (dados !== null) {
    const { indicadores, ultimas } = dados
    conteudo =
      indicadores.totalRegistros === 0 ? (
        <p className="painel__vazio">Nenhum registro ainda.</p>
      ) : (
        <>
          <ul className="painel__cartoes">
            {cartoes.map((cartao) => (
              <li key={cartao.chave}>
                <Cartao className={`painel__cartao painel__cartao--${cartao.tom}`}>
                  <cartao.icone size={24} aria-hidden="true" className="painel__cartao-icone" />
                  <strong className="painel__cartao-numero">
                    {formatarNumero(indicadores[cartao.chave])}
                  </strong>
                  <span className="painel__cartao-rotulo">{cartao.rotulo}</span>
                </Cartao>
              </li>
            ))}
          </ul>

          <section className="painel__secao" aria-labelledby="painel-outros">
            <h2 id="painel-outros">Outros indicadores</h2>
            <dl className="painel__indicadores">
              {outrosIndicadores.map((item) => (
                <div key={item.chave} className="painel__indicador">
                  <dt>{item.rotulo}</dt>
                  <dd>{formatarNumero(indicadores[item.chave])}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="painel__secao" aria-labelledby="painel-ultimas">
            <h2 id="painel-ultimas">Últimas ocorrências</h2>
            <ul className="painel__ultimas">
              {ultimas.map((item) => (
                <li key={item.id}>
                  <Link className="painel__ultima" to={`/admin/ocorrencias/${item.id}`}>
                    <strong>{formatarProtocolo(item.numero)}</strong>
                    <EmblemaStatus situacao={item.situacao} />
                    <span>{formatarDataHora(item.criadoEm)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link className="painel__ver-todas" to="/admin/ocorrencias">
              Ver todas
            </Link>
          </section>
        </>
      )
  }

  return (
    <article className="painel" aria-busy={carregando || undefined}>
      {cabecalho}
      {conteudo}
    </article>
  )
}
