import { useNavigate } from 'react-router'
import { useSessao } from '../autenticacao/useSessao'
import { Alerta } from './Alerta'
import { Botao } from './Botao'
import './AvisoPermissao.css'

interface PropsAvisoPermissao {
  /** `detail` do Problem Detail da API (403), quando existir. */
  detalhe?: string
}

/**
 * 403 (API-FRONT §6.2.5): usuário logado sem papel ADMIN.
 * Não redireciona para o login — a senha está certa — e oferece Sair.
 */
export function AvisoPermissao({ detalhe }: PropsAvisoPermissao) {
  const { sair } = useSessao()
  const navegar = useNavigate()

  async function aoSair() {
    await sair()
    navegar('/admin/login', { replace: true })
  }

  return (
    <Alerta tipo="erro" titulo="Seu usuário não tem permissão de administrador">
      <span className="aviso-permissao__detalhe">
        {detalhe ?? 'Seu usuário não tem permissão para acessar este recurso.'}
      </span>
      <div className="aviso-permissao__acoes">
        <Botao variante="contorno" type="button" onClick={aoSair}>
          Sair
        </Botao>
      </div>
    </Alerta>
  )
}
