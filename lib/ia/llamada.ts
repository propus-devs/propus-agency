/**
 * Llamada a la API de mensajes de Anthropic. Sin dependencias: un `fetch`. Recibe
 * la clave y la función `fetch` por parámetro (no lee el entorno), así se prueba
 * sin red y sin clave. No registra NUNCA lo que se manda ni lo que contesta: son
 * borradores de contratos.
 *
 * Importa con extensión `.ts` para poder probarse con `node --test`.
 */
import type { PeticionIA } from "./minimo.ts"

export const MODELO_POR_DEFECTO = "claude-sonnet-5-5"
const URL_API = "https://api.anthropic.com/v1/messages"
const VERSION_API = "2023-06-01"
const MAX_TOKENS = 900
const MAX_CARACTERES = 4000

export type ResultadoIA = { ok: true; texto: string } | { ok: false; error: string }

export async function pedirTexto(
  peticion: PeticionIA,
  opciones: { apiKey: string; modelo?: string; tiempoMs?: number; fetchFn?: typeof fetch }
): Promise<ResultadoIA> {
  const fetchFn = opciones.fetchFn ?? fetch
  const control = new AbortController()
  const temporizador = setTimeout(() => control.abort(), opciones.tiempoMs ?? 45_000)
  try {
    const respuesta = await fetchFn(URL_API, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": opciones.apiKey,
        "anthropic-version": VERSION_API,
      },
      body: JSON.stringify({
        model: opciones.modelo || MODELO_POR_DEFECTO,
        max_tokens: MAX_TOKENS,
        system: peticion.sistema,
        messages: [{ role: "user", content: peticion.usuario }],
      }),
      signal: control.signal,
    })
    if (respuesta.status === 429) return { ok: false, error: "ia-limite" }
    if (!respuesta.ok) return { ok: false, error: "ia-error" }
    const datos = (await respuesta.json()) as { content?: { type?: string; text?: string }[] }
    const texto = (datos.content ?? [])
      .filter((b) => b.type === "text" && typeof b.text === "string")
      .map((b) => b.text)
      .join("\n")
      .trim()
    if (!texto) return { ok: false, error: "ia-vacia" }
    return { ok: true, texto: texto.slice(0, MAX_CARACTERES) }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: "ia-tiempo" }
    return { ok: false, error: "ia-error" }
  } finally {
    clearTimeout(temporizador)
  }
}
