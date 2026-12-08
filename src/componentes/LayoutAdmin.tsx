import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { Download, LayoutDashboard, List, LogOut, Megaphone, Menu, Plus, X } from 'lucide-react'
import { useSessao } from '../autenticacao/useSessao'
import logoProjeto from '../assets/logo-projeto.png'
import { exportarCsv } from '../api/admin'
import { ErroApi } from '../api/http'
import { baixarArquivo } from '../util/download'
import { instituicao } from '../util/instituicao'
import { Botao } from './Botao'
import './LayoutAdmin.css'

const itensMenu = [
  { para: '/admin', rotulo: 'Painel', icone: LayoutDashboard, fim: true },
  { para: '/admin/ocorrencias', rotulo: 'Ocorrências', icone: List, fim: false },
  { para: '/registrar', rotulo: 'Novo registro', icone: Plus, fim: false },
] as const

/** Layout do painel da equipe: menu lateral (marinho), cabeçalho com
 *  "Equipe" e Sair, área principal branca. No celular o menu vira botão. */
export function LayoutAdmin() {
  const [menuAberto, setMenuAberto] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [erroExportacao, setErroExportacao] = useState<string | null>(null)
  const botaoMenu = useRef<HTMLButtonElement>(null)
  const { sair } = useSessao()
  const navegar = useNavigate()

  useEffect(() => {
    if (!menuAberto) return
    function aoTeclarEsc(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        setMenuAberto(false)
        botaoMenu.current?.focus()
      }
    }
    document.addEventListener('keydown', aoTeclarEsc)
    return () => document.removeEventListener('keydown', aoTeclarEsc)
  }, [menuAberto])

  async function aoSair() {
    await sair()
    navegar('/admin/login', { replace: true })
  }

  /** Exporta o CSV completo (sem filtros, §7.5) e baixa no navegador. */
  async function aoExportar() {
    setExportando(true)
    setErroExportacao(null)
    try {
      const arquivo = await exportarCsv({})
      baixarArquivo(arquivo.conteudo, arquivo.nome)
    } catch (falha: unknown) {
      setErroExportacao(
        falha instanceof ErroApi ? falha.detalhe : 'Não foi possível exportar a planilha.',
      )
    } finally {
      setExportando(false)
    }
  }

  return (
    <>
      <a className="pular-conteudo" href="#conteudo">
        Ir para o conteúdo
      </a>
      <div className="layout-admin">
        <nav
          id="menu-admin"
          className={`menu-admin${menuAberto ? ' menu-admin--aberto' : ''}`}
          aria-label="Menu da equipe"
        >
          <span className="menu-admin__marca">
            <img src={logoProjeto} width={44} height={26} alt="" />
            <span>
              <strong>Território Limpo</strong>
              <small>{instituicao.nomeUnidade}</small>
            </span>
          </span>

          {itensMenu.map((item) => (
            <NavLink
              key={item.para}
              to={item.para}
              end={item.fim}
              className={({ isActive }) =>
                `menu-admin__item${isActive ? ' menu-admin__item--ativo' : ''}`
              }
              onClick={() => setMenuAberto(false)}
            >
              <item.icone size={20} aria-hidden="true" />
              {item.rotulo}
            </NavLink>
          ))}

          <Botao
            variante="claro"
            className="menu-admin__exportar"
            onClick={aoExportar}
            carregando={exportando}
          >
            <Download size={20} aria-hidden="true" />
            {exportando ? 'Gerando planilha…' : 'Exportar planilha'}
          </Botao>
          {erroExportacao !== null && (
            <p className="menu-admin__erro" role="alert">
              {erroExportacao}
            </p>
          )}

          <Botao variante="claro" className="menu-admin__sair" onClick={aoSair}>
            <LogOut size={20} aria-hidden="true" />
            Sair
          </Botao>
        </nav>

        <div className="layout-admin__coluna">
          <header className="topo-admin">
            <button
              ref={botaoMenu}
              type="button"
              className="topo-admin__menu-botao"
              aria-expanded={menuAberto}
              aria-controls="menu-admin"
              onClick={() => setMenuAberto((aberto) => !aberto)}
            >
              {menuAberto ? (
                <X size={20} aria-hidden="true" />
              ) : (
                <Menu size={20} aria-hidden="true" />
              )}
              Menu
            </button>
            <span className="topo-admin__identidade">Equipe</span>
            <Botao variante="contorno" className="topo-admin__sair" onClick={aoSair}>
              <LogOut size={20} aria-hidden="true" />
              Sair
            </Botao>
          </header>

          <main id="conteudo" className="layout-admin__conteudo">
            <Outlet />
            <p className="layout-admin__nota">
              <Megaphone size={20} aria-hidden="true" />
              <span>{instituicao.avisoEncaminhamento}</span>
            </p>
          </main>
        </div>
      </div>
    </>
  )
}
