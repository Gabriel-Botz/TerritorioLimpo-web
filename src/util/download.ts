/**
 * Baixa um Blob como arquivo no navegador (§7.7: sempre `fetch` com token,
 * nunca `<a href>` direto — o link simples não envia Authorization).
 */
export function baixarArquivo(conteudo: Blob, nome: string): void {
  const url = URL.createObjectURL(conteudo)
  const ancora = document.createElement('a')
  ancora.href = url
  ancora.download = nome
  document.body.appendChild(ancora)
  ancora.click()
  ancora.remove()
  URL.revokeObjectURL(url)
}
