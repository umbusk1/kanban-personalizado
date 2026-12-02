// Responsables de una Hoja — dic 2026
// Sirve para partir el calendario de un Bonsai en un enlace por persona (YouRadar admite hasta 7).
// Una Hoja tiene responsable de dos maneras, y valen las dos:
//   1. Escrito al inicio del título, antes de los dos puntos: «Mamá: definir receta…».
//      Se admiten varias personas: «Mamá y Abuela: …», «Papá, Primos: …».
//      «Todos: …» (o Todas, Familia, Equipo) va en el calendario de cada persona.
//   2. La persona asignada a la Hoja (usuario de KanbanBonsai), por su nombre o su correo.
// Las Hojas sin responsable solo aparecen en el enlace general del Bonsai.

export type Responsable = { nombre: string; clave: string }

// Clave para el enlace: sin acentos, en minúsculas, con guiones («Tía Carmen» → «tia-carmen»)
export const claveDe = (nombre: string) =>
  nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)

const TODOS = new Set(["todos", "todas", "todes", "familia", "equipo", "everyone", "all"])

// «Mamá: definir receta» → { nombres: ["Mamá"], resto: "definir receta" }. Sin prefijo → null.
// Para no confundir cualquier texto con un nombre: el prefijo tiene a lo sumo 30 letras,
// no lleva números ni signos raros y después de los dos puntos tiene que haber texto.
export function prefijoDelTitulo(titulo: string): { nombres: string[]; resto: string } | null {
  const m = titulo.match(/^\s*([^:\d()[\]{}#@/\\|]{1,30}?)\s*:\s+(\S[\s\S]*)$/)
  if (!m) return null
  const nombres = m[1]
    .split(/\s*(?:,|&|\+|\by\b|\be\b)\s*/i)
    .map((n) => n.trim())
    .filter(Boolean)
  if (nombres.length === 0 || nombres.some((n) => n.split(/\s+/).length > 3)) return null
  return { nombres, resto: m[2].trim() }
}

type HojaConResponsable = { title: string; assignee?: { name: string | null; email: string } | null }

const nombreDeUsuario = (u: { name: string | null; email: string }) => (u.name?.trim() || u.email.split("@")[0])

// Responsables de una Hoja. paraTodos = la Hoja dice «Todos: …».
export function responsablesDe(h: HojaConResponsable): { personas: Responsable[]; paraTodos: boolean } {
  const personas: Responsable[] = []
  let paraTodos = false
  const sumar = (nombre: string) => {
    const clave = claveDe(nombre)
    if (!clave) return
    if (TODOS.has(clave)) { paraTodos = true; return }
    if (!personas.some((p) => p.clave === clave)) personas.push({ nombre, clave })
  }
  prefijoDelTitulo(h.title)?.nombres.forEach(sumar)
  if (h.assignee) sumar(nombreDeUsuario(h.assignee))
  return { personas, paraTodos }
}

// Lista de personas de un Bonsai, con cuántas Hojas tiene cada una (incluidas las de «Todos»)
export function personasDelBonsai(hojas: HojaConResponsable[]): { personas: (Responsable & { hojas: number })[]; sinResponsable: number } {
  const mapa = new Map<string, Responsable & { hojas: number }>()
  let deTodos = 0
  let sinResponsable = 0
  for (const h of hojas) {
    const r = responsablesDe(h)
    if (r.paraTodos) deTodos++
    if (!r.paraTodos && r.personas.length === 0) sinResponsable++
    for (const p of r.personas) {
      const antes = mapa.get(p.clave)
      mapa.set(p.clave, { nombre: antes?.nombre ?? p.nombre, clave: p.clave, hojas: (antes?.hojas ?? 0) + 1 })
    }
  }
  const personas = Array.from(mapa.values())
    .map((p) => ({ ...p, hojas: p.hojas + deTodos }))
    .sort((a, b) => b.hojas - a.hojas || a.nombre.localeCompare(b.nombre, "es"))
  return { personas, sinResponsable }
}

// ¿Esta Hoja va en el calendario de esta persona?
export function esDe(h: HojaConResponsable, clave: string): boolean {
  const r = responsablesDe(h)
  return r.paraTodos || r.personas.some((p) => p.clave === clave)
}

// En el calendario de una persona, el título ya no necesita su nombre delante.
// Si la Hoja es de varias personas, se deja como está, para que se vea con quién se comparte.
export function tituloParaPersona(titulo: string, clave: string): string {
  const p = prefijoDelTitulo(titulo)
  if (!p) return titulo
  const claves = p.nombres.map(claveDe)
  return claves.length === 1 && claves[0] === clave ? p.resto : titulo
}
