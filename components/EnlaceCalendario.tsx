"use client"
// Botón «Enlace para YouRadar»: muestra el enlace privado del calendario del bonsai,
// para pegarlo una sola vez en YouRadar (o Google/Apple) y que se actualice solo.
import { useState } from "react"

type Persona = { nombre: string; hojas: number; url: string }

export default function EnlaceCalendario({ bonsaiId, compacto = false }: { bonsaiId: string; compacto?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const [url, setUrl] = useState("")
  const [personas, setPersonas] = useState<Persona[]>([])
  const [sinResponsable, setSinResponsable] = useState(0)
  const [copiada, setCopiada] = useState("")
  const [estado, setEstado] = useState<"" | "cargando" | "copiado" | "error" | "cambiado">("")

  const pedir = async (cambiar: boolean) => {
    setEstado("cargando")
    try {
      const r = await fetch(`/api/bonsais/${bonsaiId}/enlace-calendario`, { method: cambiar ? "POST" : "GET", cache: "no-store" })
      const d = await r.json()
      if (!r.ok || !d.url) throw new Error(d.error || "error")
      setUrl(d.url)
      setPersonas(Array.isArray(d.personas) ? d.personas : [])
      setSinResponsable(typeof d.sinResponsable === "number" ? d.sinResponsable : 0)
      setCopiada("")
      setEstado(cambiar ? "cambiado" : "")
    } catch {
      setEstado("error")
    }
  }

  const abrir = () => {
    const nuevo = !abierto
    setAbierto(nuevo)
    if (nuevo && !url) pedir(false)
  }

  const copiar = async () => {
    try { await navigator.clipboard.writeText(url); setEstado("copiado") } catch { setEstado("error") }
  }

  const copiarDe = async (p: Persona) => {
    try { await navigator.clipboard.writeText(p.url); setCopiada(p.url) } catch { setEstado("error") }
  }

  const cambiar = () => {
    if (!confirm("¿Cambiar el enlace? El anterior dejará de funcionar y tendrás que pegar el nuevo en YouRadar.")) return
    pedir(true)
  }

  const boton = compacto
    ? "block w-full text-center bg-cyan-700 hover:bg-cyan-800 text-white px-3 py-2 rounded-lg text-xs font-medium transition-colors"
    : "px-3 py-1.5 text-xs bg-cyan-700 text-white rounded-lg hover:bg-cyan-800 transition-colors font-medium"

  // El panel es un elemento aparte (ocupa toda la fila, debajo de los botones) para no estirar los demás botones
  return (
    <>
      <button type="button" onClick={abrir} className={boton} aria-expanded={abierto}
        title="Un enlace privado para suscribirte al calendario de este bonsai desde YouRadar: se actualiza solo">
        🔗 Enlace para YouRadar
      </button>
      {abierto && (
        <div className="basis-full w-full mt-1 p-3 rounded-lg border border-cyan-200 dark:border-cyan-900 bg-cyan-50 dark:bg-cyan-950/40 text-xs text-gray-700 dark:text-gray-300 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <p>Pega este enlace en YouRadar: «Mis calendarios» → «Conectar con otros calendarios» → «Pegar direcciones secretas». Lo relee solo, cada 30 minutos. También sirve para suscribirte desde Outlook o Apple. Solo verás los sprints a los que tienes acceso.</p>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar"
              className="flex-shrink-0 px-2 py-0.5 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-gray-800 text-base leading-none">
              ✕
            </button>
          </div>
          {estado === "cargando" && <p className="text-gray-500">Preparando el enlace…</p>}
          {estado === "error" && <p className="text-red-600">No pude preparar el enlace. Inténtalo de nuevo.</p>}
          {url && (
            <>
              <input readOnly value={url} onFocus={(e) => e.currentTarget.select()}
                className="w-full font-mono text-[11px] px-2 py-1.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900" />
              <div className="flex flex-wrap gap-2 items-center">
                <button type="button" onClick={copiar}
                  className="px-3 py-1.5 bg-cyan-700 text-white rounded-lg hover:bg-cyan-800 font-medium">
                  {estado === "copiado" ? "✓ Copiado" : "Copiar enlace"}
                </button>
                <button type="button" onClick={cambiar}
                  className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-white dark:hover:bg-gray-800">
                  Cambiar enlace
                </button>
                <button type="button" onClick={() => setAbierto(false)}
                  className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-white dark:hover:bg-gray-800">
                  Cerrar
                </button>
                {estado === "cambiado" && <span className="text-green-700 dark:text-green-400">Enlace nuevo listo; el anterior ya no sirve.</span>}
              </div>
              <p className="text-gray-500">Es privado, como una contraseña: quien lo tenga puede ver las hojas. Si se filtra, usa «Cambiar enlace».</p>
              {personas.length > 0 && (
                <div className="pt-2 mt-1 border-t border-cyan-200 dark:border-cyan-900 space-y-1.5">
                  <p className="font-medium text-gray-800 dark:text-gray-200">Un enlace por persona</p>
                  <p className="text-gray-500">
                    Cada enlace trae solo las hojas de esa persona: las que empiezan con su nombre («Mamá: …»), las que tiene asignadas y las de «Todos: …».
                    {personas.length > 7 && " YouRadar admite hasta 7 calendarios por radar."}
                  </p>
                  <ul className="space-y-1">
                    {personas.map((p) => (
                      <li key={p.url} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          <span className="font-medium text-gray-800 dark:text-gray-200">{p.nombre}</span>
                          <span className="text-gray-500"> · {p.hojas} {p.hojas === 1 ? "hoja" : "hojas"}</span>
                        </span>
                        <button type="button" onClick={() => copiarDe(p)}
                          className="flex-shrink-0 px-2.5 py-1 border border-cyan-300 dark:border-cyan-800 rounded-lg hover:bg-white dark:hover:bg-gray-800">
                          {copiada === p.url ? "✓ Copiado" : "Copiar enlace"}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {sinResponsable > 0 && (
                    <p className="text-gray-500">
                      {sinResponsable} {sinResponsable === 1 ? "hoja no tiene" : "hojas no tienen"} responsable: solo aparecen en el enlace general.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}
