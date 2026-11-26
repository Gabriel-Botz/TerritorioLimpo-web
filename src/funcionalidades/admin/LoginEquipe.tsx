import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { useSessao } from '../../autenticacao/useSessao'
import logoProjeto from '../../assets/logo-projeto.png'
import { Alerta } from '../../componentes/Alerta'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { Carregando } from '../../componentes/Carregando'
import { instituicao } from '../../util/instituicao'
import './LoginEquipe.css'

interface EstadoSessao {
  aviso?: string
}

/** Login da equipe (API-FRONT §7.4): Supabase Auth, sem recuperação de senha. */
export function LoginEquipe() {
  const { autenticado, carregando, entrar } = useSessao()
  const navegar = useNavigate()
  const local = useLocation()
  const aviso = (local.state as EstadoSessao | null)?.aviso ?? null

  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [senhaVisivel, setSenhaVisivel] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Já havendo sessão, vai direto para o painel.
  useEffect(() => {
    if (autenticado) navegar('/admin', { replace: true })
  }, [autenticado, navegar])

  if (carregando || autenticado) {
    return <Carregando texto="Verificando a sessão…" />
  }

  async function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      const mensagem = await entrar(email.trim(), senha)
      if (mensagem) setErro(mensagem)
      // Sucesso: o contexto muda e o efeito acima leva para /admin.
    } finally {
      setEnviando(false)
    }
  }

  return (
    <article className="login-equipe">
      <div className="login-equipe__cartao">
        <img
          src={logoProjeto}
          width={112}
          height={66}
          alt=""
          className="login-equipe__logo"
        />
        <h1 className="login-equipe__titulo">Acesso da equipe</h1>

        {aviso && <Alerta tipo="aviso">{aviso}</Alerta>}

        <form className="login-equipe__form" onSubmit={aoEnviar} noValidate>
          {erro && <Alerta tipo="erro">{erro}</Alerta>}

          <Campo id="login-email" rotulo="E-mail" obrigatorio>
            {(props) => (
              <input
                type="email"
                name="username"
                autoComplete="username"
                inputMode="email"
                required
                {...props}
                value={email}
                onChange={(evento) => setEmail(evento.target.value)}
              />
            )}
          </Campo>

          <Campo id="login-senha" rotulo="Senha" obrigatorio>
            {(props) => (
              <div className="login-equipe__senha">
                <input
                  type={senhaVisivel ? 'text' : 'password'}
                  name="current-password"
                  autoComplete="current-password"
                  required
                  {...props}
                  value={senha}
                  onChange={(evento) => setSenha(evento.target.value)}
                />
                <button
                  type="button"
                  className="login-equipe__senha-botao"
                  aria-pressed={senhaVisivel}
                  onClick={() => setSenhaVisivel((visivel) => !visivel)}
                >
                  {senhaVisivel ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                  {senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'}
                </button>
              </div>
            )}
          </Campo>

          <Botao type="submit" carregando={enviando} ocuparLargura>
            {enviando ? 'Entrando…' : 'Entrar'}
          </Botao>
        </form>

        <p className="login-equipe__apoio">{instituicao.fraseAcessoEquipe}</p>
      </div>
    </article>
  )
}
