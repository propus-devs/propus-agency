/**
 * Tope de llamadas a la IA por hora, para que un clic nervioso o un bucle no
 * gasten el saldo. En memoria (se reinicia al reiniciar el servidor): el admin
 * es de dos personas y esto es solo un freno, no una cuota.
 */
export function crearLimitador(maximo: number, ventanaMs: number) {
  const instantes: number[] = []
  return {
    /** Anota una llamada y dice si cabe. Si no cabe, no se anota. */
    intentar(ahora: number): boolean {
      while (instantes.length > 0 && ahora - instantes[0] >= ventanaMs) instantes.shift()
      if (instantes.length >= maximo) return false
      instantes.push(ahora)
      return true
    },
  }
}
