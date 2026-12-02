// Arma el .ics de un Bonsai para una persona: solo los Sprints a los que esa persona tiene acceso.
// Lo usan la descarga con sesión (/api/bonsais/:id/ics) y el enlace privado (/api/calendario/:llave).
import { randomBytes } from "crypto"
import { prisma } from "@/lib/prisma"
import { generarIcs } from "@/lib/ics"
import { esDe, personasDelBonsai, tituloParaPersona } from "@/lib/responsables"

// Las Hojas de un Bonsai que la persona puede ver (solo los Sprints a los que tiene acceso)
async function hojasVisibles(bonsaiId: string, userId: string) {
  const bonsai = await prisma.bonsai.findUnique({
    where: { id: bonsaiId },
    include: {
      sprints: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        include: {
          members: true,
          columns: {
            orderBy: { position: "asc" },
            include: { cards: { orderBy: { position: "asc" }, include: { assignee: { select: { name: true, email: true } } } } },
          },
        },
      },
    },
  })
  if (!bonsai) return { error: "Bonsai no encontrado", status: 404 } as const
  const esDueño = bonsai.ownerId === userId
  // Quien no es dueño del Bonsai solo ve los Sprints a los que tiene acceso
  const sprints = bonsai.sprints.filter((s) => esDueño || s.ownerId === userId || s.members.some((m) => m.userId === userId))
  if (sprints.length === 0) return { error: "No tienes acceso a este bonsai", status: 403 } as const
  const hojas = sprints.flatMap((s) =>
    s.columns.flatMap((col) => col.cards.map((c) => ({ ...c, columnName: col.name, sprintName: s.name }))))
  return { nombre: bonsai.name, hojas } as const
}

// clavePersona (opcional): solo las Hojas de esa persona, como «tia-carmen» (ver lib/responsables.ts)
export async function icsDeBonsai(bonsaiId: string, userId: string, urlBase: string, clavePersona?: string) {
  const r = await hojasVisibles(bonsaiId, userId)
  if ("error" in r) return { error: r.error, status: r.status } as const
  if (!clavePersona) {
    const { ics } = generarIcs(r.nombre, r.hojas, urlBase)
    return { ics, nombre: r.nombre } as const
  }
  const deLaPersona = r.hojas.filter((h) => esDe(h, clavePersona))
  const persona = personasDelBonsai(r.hojas).personas.find((p) => p.clave === clavePersona)
  // El calendario de una persona se llama solo como ella («Abuela»): YouRadar usa ese nombre para su zona,
  // en el radar y en el Playground. Además, YouRadar escoge un dibujo para toda la zona si el nombre trae
  // ciertas palabras (con «familia», por ejemplo, todas salían con un control de juegos); con solo el nombre
  // de la persona, cada actividad se dibuja según su título.
  const nombre = persona?.nombre ?? clavePersona
  const hojas = deLaPersona.map((h) => ({ ...h, title: tituloParaPersona(h.title, clavePersona) }))
  const { ics } = generarIcs(nombre, hojas, urlBase, clavePersona)
  return { ics, nombre } as const
}

// Personas del Bonsai (por el prefijo del título o la persona asignada), para ofrecer un enlace a cada una
export async function personasDeBonsai(bonsaiId: string, userId: string) {
  const r = await hojasVisibles(bonsaiId, userId)
  if ("error" in r) return { personas: [], sinResponsable: 0 }
  return personasDelBonsai(r.hojas)
}

// ¿La persona ve al menos un Sprint de este Bonsai?
export async function tieneAccesoBonsai(bonsaiId: string, userId: string) {
  const b = await prisma.bonsai.findFirst({
    where: {
      id: bonsaiId,
      OR: [
        { ownerId: userId },
        { sprints: { some: { OR: [{ ownerId: userId }, { members: { some: { userId } } }] } } },
      ],
    },
    select: { id: true },
  })
  return !!b
}

// Llave secreta del enlace: 32 caracteres al azar (192 bits)
export const nuevaLlave = () => randomBytes(24).toString("base64url")
