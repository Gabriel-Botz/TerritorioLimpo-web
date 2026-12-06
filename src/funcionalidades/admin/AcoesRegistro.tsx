import { useState, type FormEvent } from 'react'
import {
  confirmarLocalizacao,
  definirPrioridade,
  marcarAreaVulneravel,
  mudarSituacao,
} from '../../api/detalhe'
import { ErroApi } from '../../api/http'
import { Alerta } from '../../componentes/Alerta'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { GrupoOpcoes, Opcao } from '../../componentes/GrupoOpcoes'
import { niveisPrioridade, situacoes } from '../../tipos'
import type { Ocorrencia, Prioridade, Situacao } from '../../tipos'
import { rotulosPrioridade, rotulosSituacao } from '../../util/rotulos'
import './AcoesRegistro.css'

/** Limites do contrato (API-FRONT §7.8–§7.11). */
const LIMITES = {
  observacao: 2000,
  motivo: 500,
} as const

interface PropsAcoesRegistro {
  ocorrencia: Ocorrencia
  /** Substitui o estado local pelo detalhe atualizado (sem novo fetch). */
  aoAtualizar: (nova: Ocorrencia) => void
}

/** Mensagem de uma falha de requisição, incluindo os erros de campo, se houver. */
function mensagemDaFalha(falha: unknown, padrao: string): string {
  if (!(falha instanceof ErroApi)) return padrao
  if (falha.erros.length > 0) {
    return [falha.detalhe, ...falha.erros.map((erro) => erro.mensagem)].join(' ')
  }
  return falha.detalhe
}

/** Atualizar situação (§7.8): 6 situações, observação condicional, 409/422. */
function FormularioSituacao({ ocorrencia, aoAtualizar }: PropsAcoesRegistro) {
  const [destino, setDestino] = useState<Situacao | ''>('')
  const [observacao, setObservacao] = useState('')
  const [erros, setErros] = useState<{ destino?: string; observacao?: string }>({})
  const [falha, setFalha] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const obrigatoria = destino === 'RESOLVIDA' || ocorrencia.situacao === 'RESOLVIDA'

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setFalha(null)
    setSucesso(null)

    if (destino === '') {
      setErros({ destino: 'Selecione a situação de destino.' })
      return
    }
    if (destino === ocorrencia.situacao) {
      setErros({ destino: 'A ocorrência já está nesta situação.' })
      return
    }
    if (destino === 'RESOLVIDA' && observacao.trim() === '') {
      setErros({
        observacao:
          'Informe a confirmação de que o local foi atendido para marcar como resolvida.',
      })
      return
    }
    if (ocorrencia.situacao === 'RESOLVIDA' && observacao.trim() === '') {
      setErros({ observacao: 'Informe o motivo para reabrir uma ocorrência já resolvida.' })
      return
    }
    if (observacao.length > LIMITES.observacao) {
      setErros({ observacao: `A observação pode ter no máximo ${LIMITES.observacao} caracteres.` })
      return
    }

    setErros({})

    setEnviando(true)
    mudarSituacao(ocorrencia.id, destino, observacao.trim() || undefined)
      .then((nova) => {
        aoAtualizar(nova)
        setSucesso('Situação atualizada.')
        setDestino('')
        setObservacao('')
      })
      .catch((falhaErro: unknown) => {
        setFalha(
          mensagemDaFalha(falhaErro, 'Não foi possível atualizar a situação. Tente novamente.'),
        )
      })
      .finally(() => setEnviando(false))
  }

  return (
    <form className="detalhe-acao" onSubmit={aoEnviar} noValidate>
      <Campo
        id="detalhe-situacao-destino"
        rotulo="Situação de destino"
        obrigatorio
        erro={erros.destino ?? null}
      >
        {(props) => (
          <select
            {...props}
            value={destino}
            onChange={(evento) => setDestino(evento.target.value as Situacao | '')}
          >
            <option value="">Selecione a situação</option>
            {situacoes.map((valor) => (
              <option key={valor} value={valor}>
                {rotulosSituacao[valor]}
              </option>
            ))}
          </select>
        )}
      </Campo>

      <Campo
        id="detalhe-situacao-observacao"
        rotulo="Observação"
        obrigatorio={obrigatoria}
        opcional={!obrigatoria}
        erro={erros.observacao ?? null}
        dica={
          obrigatoria
            ? `Obrigatória nesta situação: ${observacao.length} de ${LIMITES.observacao} caracteres.`
            : `${observacao.length} de ${LIMITES.observacao} caracteres.`
        }
      >
        {(props) => (
          <textarea
            {...props}
            rows={3}
            value={observacao}
            onChange={(evento) => setObservacao(evento.target.value)}
          />
        )}
      </Campo>

      {falha !== null && <Alerta tipo="erro">{falha}</Alerta>}
      {sucesso !== null && <Alerta tipo="sucesso">{sucesso}</Alerta>}

      <div>
        <Botao type="submit" carregando={enviando}>
          Atualizar situação
        </Botao>
      </div>
    </form>
  )
}

/** Prioridade manual (§7.9): Baixa/Média/Alta + motivo opcional. */
function FormularioPrioridade({ ocorrencia, aoAtualizar }: PropsAcoesRegistro) {
  const [prioridade, setPrioridade] = useState<Prioridade | ''>('')
  const [motivo, setMotivo] = useState('')
  const [erros, setErros] = useState<{ prioridade?: string; motivo?: string }>({})
  const [falha, setFalha] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setFalha(null)
    setSucesso(null)

    if (prioridade === '') {
      setErros({ prioridade: 'Selecione a prioridade.' })
      return
    }
    if (motivo.length > LIMITES.motivo) {
      setErros({ motivo: `O motivo pode ter no máximo ${LIMITES.motivo} caracteres.` })
      return
    }

    setErros({})

    setEnviando(true)
    definirPrioridade(ocorrencia.id, prioridade, motivo.trim() || undefined)
      .then((nova) => {
        aoAtualizar(nova)
        setSucesso('Prioridade atualizada.')
        setPrioridade('')
        setMotivo('')
      })
      .catch((falhaErro: unknown) => {
        setFalha(
          mensagemDaFalha(falhaErro, 'Não foi possível atualizar a prioridade. Tente novamente.'),
        )
      })
      .finally(() => setEnviando(false))
  }

  return (
    <form className="detalhe-acao" onSubmit={aoEnviar} noValidate>
      <Campo
        id="detalhe-prioridade-valor"
        rotulo="Nova prioridade"
        obrigatorio
        erro={erros.prioridade ?? null}
      >
        {(props) => (
          <select
            {...props}
            value={prioridade}
            onChange={(evento) => setPrioridade(evento.target.value as Prioridade | '')}
          >
            <option value="">Selecione a prioridade</option>
            {niveisPrioridade.map((valor) => (
              <option key={valor} value={valor}>
                {rotulosPrioridade[valor]}
              </option>
            ))}
          </select>
        )}
      </Campo>

      <Campo
        id="detalhe-prioridade-motivo"
        rotulo="Motivo"
        opcional
        erro={erros.motivo ?? null}
        dica={`${motivo.length} de ${LIMITES.motivo} caracteres.`}
      >
        {(props) => (
          <textarea
            {...props}
            rows={2}
            value={motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
          />
        )}
      </Campo>

      {falha !== null && <Alerta tipo="erro">{falha}</Alerta>}
      {sucesso !== null && <Alerta tipo="sucesso">{sucesso}</Alerta>}

      <div>
        <Botao type="submit" carregando={enviando}>
          Atualizar prioridade
        </Botao>
      </div>
    </form>
  )
}

/** Área vulnerável verificada (§7.10): true / false / null. */
function FormularioArea({ ocorrencia, aoAtualizar }: PropsAcoesRegistro) {
  const [valor, setValor] = useState<'sim' | 'nao' | 'sem'>(
    ocorrencia.areaVulneravel === null ? 'sem' : ocorrencia.areaVulneravel ? 'sim' : 'nao',
  )
  const [falha, setFalha] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setFalha(null)
    setSucesso(null)

    setEnviando(true)
    marcarAreaVulneravel(ocorrencia.id, valor === 'sim' ? true : valor === 'nao' ? false : null)
      .then((nova) => {
        aoAtualizar(nova)
        setSucesso('Área vulnerável atualizada.')
      })
      .catch((falhaErro: unknown) => {
        setFalha(
          mensagemDaFalha(
            falhaErro,
            'Não foi possível atualizar a área vulnerável. Tente novamente.',
          ),
        )
      })
      .finally(() => setEnviando(false))
  }

  return (
    <form className="detalhe-acao" onSubmit={aoEnviar} noValidate>
      <GrupoOpcoes id="detalhe-area" legenda="Área vulnerável verificada" orientacao="linha">
        <Opcao
          nome="detalhe-area"
          valor="sim"
          rotulo="Sim"
          marcado={valor === 'sim'}
          aoMudar={() => setValor('sim')}
        />
        <Opcao
          nome="detalhe-area"
          valor="nao"
          rotulo="Não"
          marcado={valor === 'nao'}
          aoMudar={() => setValor('nao')}
        />
        <Opcao
          nome="detalhe-area"
          valor="sem"
          rotulo="Não verificado"
          marcado={valor === 'sem'}
          aoMudar={() => setValor('sem')}
        />
      </GrupoOpcoes>

      {falha !== null && <Alerta tipo="erro">{falha}</Alerta>}
      {sucesso !== null && <Alerta tipo="sucesso">{sucesso}</Alerta>}

      <div>
        <Botao type="submit" carregando={enviando}>
          Atualizar área vulnerável
        </Botao>
      </div>
    </form>
  )
}

/** Confirmar localização (§7.11): faixa de coordenadas e precisão. */
function FormularioLocalizacao({ ocorrencia, aoAtualizar }: PropsAcoesRegistro) {
  const [latitude, setLatitude] = useState(
    ocorrencia.latitude === null ? '' : String(ocorrencia.latitude),
  )
  const [longitude, setLongitude] = useState(
    ocorrencia.longitude === null ? '' : String(ocorrencia.longitude),
  )
  const [precisao, setPrecisao] = useState(
    ocorrencia.precisaoMetros === null ? '' : String(ocorrencia.precisaoMetros),
  )
  const [erros, setErros] = useState<{
    latitude?: string
    longitude?: string
    precisao?: string
  }>({})
  const [falha, setFalha] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setFalha(null)
    setSucesso(null)

    const novosErros: { latitude?: string; longitude?: string; precisao?: string } = {}
    const valorLatitude = latitude.trim()
    const valorLongitude = longitude.trim()
    const valorPrecisao = precisao.trim()

    if (valorLatitude === '') {
      novosErros.latitude = 'Informe a latitude.'
    } else if (!Number.isFinite(Number(valorLatitude))) {
      novosErros.latitude = 'Informe um número válido para a latitude.'
    } else if (Number(valorLatitude) < -90 || Number(valorLatitude) > 90) {
      novosErros.latitude = 'A latitude deve estar entre -90 e 90.'
    }

    if (valorLongitude === '') {
      novosErros.longitude = 'Informe a longitude.'
    } else if (!Number.isFinite(Number(valorLongitude))) {
      novosErros.longitude = 'Informe um número válido para a longitude.'
    } else if (Number(valorLongitude) < -180 || Number(valorLongitude) > 180) {
      novosErros.longitude = 'A longitude deve estar entre -180 e 180.'
    }

    if (valorPrecisao !== '') {
      if (!Number.isFinite(Number(valorPrecisao))) {
        novosErros.precisao = 'Informe um número válido para a precisão.'
      } else if (Number(valorPrecisao) < 0) {
        novosErros.precisao = 'A precisão não pode ser negativa.'
      }
    }

    setErros(novosErros)
    if (Object.keys(novosErros).length > 0) return

    setEnviando(true)
    confirmarLocalizacao(ocorrencia.id, {
      latitude: Number(valorLatitude),
      longitude: Number(valorLongitude),
      precisaoMetros: valorPrecisao === '' ? undefined : Number(valorPrecisao),
    })
      .then((nova) => {
        aoAtualizar(nova)
        setSucesso('Localização confirmada.')
      })
      .catch((falhaErro: unknown) => {
        setFalha(
          mensagemDaFalha(
            falhaErro,
            'Não foi possível confirmar a localização. Tente novamente.',
          ),
        )
      })
      .finally(() => setEnviando(false))
  }

  return (
    <form className="detalhe-acao" onSubmit={aoEnviar} noValidate>
      <Campo
        id="detalhe-localizacao-latitude"
        rotulo="Latitude"
        obrigatorio
        erro={erros.latitude ?? null}
        dica="Entre -90 e 90."
      >
        {(props) => (
          <input
            {...props}
            type="number"
            step="any"
            value={latitude}
            onChange={(evento) => setLatitude(evento.target.value)}
          />
        )}
      </Campo>

      <Campo
        id="detalhe-localizacao-longitude"
        rotulo="Longitude"
        obrigatorio
        erro={erros.longitude ?? null}
        dica="Entre -180 e 180."
      >
        {(props) => (
          <input
            {...props}
            type="number"
            step="any"
            value={longitude}
            onChange={(evento) => setLongitude(evento.target.value)}
          />
        )}
      </Campo>

      <Campo
        id="detalhe-localizacao-precisao"
        rotulo="Precisão aproximada (metros)"
        opcional
        erro={erros.precisao ?? null}
      >
        {(props) => (
          <input
            {...props}
            type="number"
            step="any"
            min={0}
            value={precisao}
            onChange={(evento) => setPrecisao(evento.target.value)}
          />
        )}
      </Campo>

      {falha !== null && <Alerta tipo="erro">{falha}</Alerta>}
      {sucesso !== null && <Alerta tipo="sucesso">{sucesso}</Alerta>}

      <div>
        <Botao type="submit" carregando={enviando}>
          Confirmar localização
        </Botao>
      </div>
    </form>
  )
}

/** Ações do resumo (§7.8.1): situação, prioridade, área vulnerável e localização. */
export function AcoesRegistro({ ocorrencia, aoAtualizar }: PropsAcoesRegistro) {
  return (
    <div className="detalhe__acoes">
      <h3>Atualizar situação</h3>
      <FormularioSituacao ocorrencia={ocorrencia} aoAtualizar={aoAtualizar} />

      <h3>Prioridade manual</h3>
      <FormularioPrioridade ocorrencia={ocorrencia} aoAtualizar={aoAtualizar} />

      <h3>Área vulnerável verificada</h3>
      <FormularioArea ocorrencia={ocorrencia} aoAtualizar={aoAtualizar} />

      <h3>Confirmar localização</h3>
      <FormularioLocalizacao ocorrencia={ocorrencia} aoAtualizar={aoAtualizar} />
    </div>
  )
}
