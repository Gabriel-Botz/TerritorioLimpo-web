import { ArrowRight, Camera, CircleCheck, ListChecks, MapPin, TriangleAlert } from 'lucide-react'
import heroWebp from '../../assets/hero-territorio.webp'
import heroJpg from '../../assets/hero-territorio.jpg'
import { Cartao } from '../../componentes/Cartao'
import { LinkBotao } from '../../componentes/LinkBotao'
import { instituicao } from '../../util/instituicao'
import './Inicio.css'

const cartoes = [
  {
    icone: MapPin,
    titulo: 'Registre um ponto',
    texto: 'Informe onde há descarte irregular de lixo ou entulho no território.',
  },
  {
    icone: Camera,
    titulo: 'Envie uma foto',
    texto: 'Uma imagem ajuda a equipe a reconhecer o local e o tipo de material.',
  },
  {
    icone: CircleCheck,
    titulo: 'Compartilhe a localização',
    texto: 'A coordenada registrada guia a equipe até o ponto indicado.',
  },
  {
    icone: ListChecks,
    titulo: 'A equipe acompanha',
    texto: instituicao.fraseEquipeAcompanha,
  },
] as const

const passos = [
  {
    numero: 1,
    titulo: 'Registre o ponto',
    texto: 'Descreva a situação e indique onde o descarte está acontecendo.',
  },
  {
    numero: 2,
    titulo: 'Envie foto e localização',
    texto: 'Anexe uma imagem e compartilhe a coordenada do local.',
  },
  {
    numero: 3,
    titulo: 'A equipe analisa e acompanha',
    texto: 'O registro passa a ser acompanhado pela equipe de saúde da unidade.',
  },
] as const

/*
 * Sete microáreas do território (genéricas, sem nomes de ACS): cor amostrada
 * do protótipo + pontos do polígono no mapa ilustrativo.
 */
const microareas = [
  { numero: 1, cor: '#3586c5', pontos: '58,42 138,18 228,32 190,86 160,132 104,92' },
  { numero: 2, cor: '#88c68e', pontos: '228,32 282,88 226,114 160,132 190,86' },
  { numero: 3, cor: '#d1c144', pontos: '282,88 292,152 254,212 203,177 160,132 226,114' },
  { numero: 4, cor: '#ecb777', pontos: '254,212 178,258 165,199 160,132 203,177' },
  { numero: 5, cor: '#eaa699', pontos: '178,258 108,246 130,186 160,132 165,199' },
  { numero: 6, cor: '#a165c5', pontos: '108,246 52,196 32,118 92,127 160,132 130,186' },
  { numero: 7, cor: '#8459c4', pontos: '32,118 58,42 104,92 160,132 92,127' },
] as const

/** Home pública: apresentação, cartões de como ajudar, passos e avisos. */
export function Inicio() {
  return (
    <article className="inicio">
      <section className="inicio__destaque" aria-labelledby="titulo-inicio">
        <div className="inicio__destaque-texto">
          <h1 id="titulo-inicio">Juntos por um território mais limpo e seguro</h1>
          <p className="inicio__descricao">
            A {instituicao.nomeProjeto} é a plataforma da {instituicao.nomeUnidade} para registrar
            pontos de descarte irregular de lixo e entulho no território. O morador indica o local,
            envia uma foto e compartilha a coordenada; a equipe recebe o registro e acompanha cada
            caso.
          </p>
          <LinkBotao to="/registrar">
            Registrar ponto de descarte
            <ArrowRight size={18} aria-hidden="true" />
          </LinkBotao>
        </div>
        <div className="inicio__imagem">
          <picture>
            <source srcSet={heroWebp} type="image/webp" />
            <img src={heroJpg} width={1280} height={801} alt="Casas entre morros verdes" />
          </picture>
          <span className="inicio__imagem-frase" aria-hidden="true">
            Um território mais saudável é possível!
          </span>
        </div>
      </section>

      <section className="inicio__secao" aria-label="Como ajudar">
        <ul className="inicio__cartoes">
          {cartoes.map((cartao) => (
            <li key={cartao.titulo}>
              <Cartao className="inicio__cartao">
                <cartao.icone size={28} aria-hidden="true" className="inicio__cartao-icone" />
                <h2>{cartao.titulo}</h2>
                <p>{cartao.texto}</p>
              </Cartao>
            </li>
          ))}
        </ul>
      </section>

      <section id="sobre" className="inicio__secao inicio__territorio" aria-labelledby="titulo-sobre">
        <div className="inicio__territorio-texto">
          <h2 id="titulo-sobre">Nosso território</h2>
          <p>
            A {instituicao.nomeUnidade} é formada por 7 microáreas, com características e
            necessidades próprias. O trabalho de saúde é desenvolvido em cada microárea por agentes
            de saúde e prevenção de riscos.
          </p>
          <p>
            A {instituicao.nomeProjeto} aproxima moradores e equipe de saúde da{' '}
            {instituicao.nomeUnidade} no cuidado com o território. Qualquer pessoa pode registrar um
            ponto de descarte irregular. {instituicao.slogan} {instituicao.frasePrivacidade}
          </p>
          <LinkBotao href="#mapa-microareas">
            Conheça as microáreas
            <ArrowRight size={18} aria-hidden="true" />
          </LinkBotao>
        </div>
        <div className="inicio__territorio-mapa" id="mapa-microareas">
          <svg
            role="img"
            aria-label="Mapa ilustrativo das 7 microáreas do território"
            viewBox="0 0 320 280"
            className="inicio__mapa-svg"
          >
            {microareas.map((area) => (
              <polygon key={area.numero} points={area.pontos} fill={area.cor} />
            ))}
          </svg>
          <ul className="inicio__legenda">
            {microareas.map((area) => (
              <li key={area.numero}>
                <span
                  className="inicio__legenda-cor"
                  style={{ backgroundColor: area.cor }}
                  aria-hidden="true"
                />
                Microárea {area.numero}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="como-funciona" className="inicio__secao" aria-labelledby="titulo-como-funciona">
        <h2 id="titulo-como-funciona">Como funciona?</h2>
        <ol className="inicio__passos">
          {passos.map((passo) => (
            <li key={passo.numero} className="inicio__passo">
              <span className="inicio__passo-numero" aria-hidden="true">
                {passo.numero}
              </span>
              <div>
                <h3>{passo.titulo}</h3>
                <p>{passo.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="inicio__avisos" aria-label="Avisos importantes">
        <div className="inicio__aviso">
          <TriangleAlert size={20} aria-hidden="true" />
          <p>{instituicao.avisoEmergencia}</p>
        </div>
        <div className="inicio__aviso">
          <TriangleAlert size={20} aria-hidden="true" />
          <p>{instituicao.avisoEncaminhamento}</p>
        </div>
      </section>
    </article>
  )
}
