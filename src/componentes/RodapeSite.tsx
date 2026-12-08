import { Link } from 'react-router'
import { MapPin, MountainSnow } from 'lucide-react'
import logoUnifase from '../assets/logo-unifase.png'
import { instituicao } from '../util/instituicao'
import './RodapeSite.css'

/** Rodapé institucional: unidade, slogan central, link discreto para o
 *  painel da equipe e faixa clara de realização. */
export function RodapeSite() {
  return (
    <footer className="rodape">
      <div className="rodape__principal folha">
        <div className="rodape__unidade-bloco">
          <span className="rodape__icone" aria-hidden="true">
            <MapPin size={20} />
          </span>
          <div>
            <p className="rodape__unidade">{instituicao.nomeUnidade}</p>
            <p className="rodape__municipio">{instituicao.municipio}</p>
          </div>
        </div>
        <p className="rodape__slogan">{instituicao.slogan}</p>
        <div className="rodape__painel-bloco">
          <Link to="/admin/login" className="rodape__painel">
            Painel da equipe
          </Link>
          <span className="rodape__icone" aria-hidden="true">
            <MountainSnow size={20} />
          </span>
        </div>
      </div>
      <div className="rodape__realizacao">
        <div className="rodape__realizacao-conteudo folha">
          <span className="rodape__realizacao-rotulo">Realização</span>
          <img
            src={logoUnifase}
            width={220}
            height={55}
            alt="UNIFASE — Centro Universitário Arthur Sá Earp Neto"
          />
        </div>
      </div>
    </footer>
  )
}
