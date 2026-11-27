import { useEffect, useState } from 'react'

/**
 * Indica se a tela atinge a largura mínima (padrão 48rem, §7.7: tabela na
 * largura cheia, cartões no celular). Sem `matchMedia` (ambiente de teste)
 * devolve `false` — a visão padrão é a de cartões.
 */
export function useTelaLarga(larguraMinima = '48rem'): boolean {
  const [larga, setLarga] = useState<boolean>(() => {
    if (typeof window.matchMedia !== 'function') return false
    return window.matchMedia(`(min-width: ${larguraMinima})`).matches
  })

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const consulta = window.matchMedia(`(min-width: ${larguraMinima})`)
    function aoMudar() {
      setLarga(consulta.matches)
    }
    consulta.addEventListener('change', aoMudar)
    return () => consulta.removeEventListener('change', aoMudar)
  }, [larguraMinima])

  return larga
}
