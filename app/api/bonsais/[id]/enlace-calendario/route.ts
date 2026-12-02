// Enlace privado del calendario de un Bonsai (para suscribirse desde YouRadar, Google o Apple)
// GET  /api/bonsais/:id/enlace-calendario — devuelve el enlace de la persona (lo crea la primera vez)
// POST /api/bonsais/:id/enlace-calendario — lo cambia: la llave anterior deja de servir
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { nuevaLlave, personasDeBonsai, tieneAccesoBonsai } from "@/lib/bonsaiIcs"

// Además del enlace general, uno por persona del Bonsai (el mismo enlace con «?persona=…»)
async function respuesta(request: Request, token: string, bonsaiId: string, userId: string) {
  const url = `${new URL(request.url).origin}/api/calendario/${token}.ics`
  const { personas, sinResponsable } = await personasDeBonsai(bonsaiId, userId)
  return NextResponse.json({
    url,
    personas: personas.map((p) => ({ nombre: p.nombre, hojas: p.hojas, url: `${url}?persona=${p.clave}` })),
    sinResponsable,
  }, { headers: { "Cache-Control": "no-store" } })
}

async function quien(params: { id: string }) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return { res: NextResponse.json({ error: "No autorizado" }, { status: 401 }) }
  if (!(await tieneAccesoBonsai(params.id, session.user.id)))
    return { res: NextResponse.json({ error: "No tienes acceso a este bonsai" }, { status: 403 }) }
  return { userId: session.user.id }
}

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const q = await quien(params)
  if ("res" in q) return q.res
  const enlace = await prisma.enlaceCalendario.upsert({
    where: { userId_bonsaiId: { userId: q.userId, bonsaiId: params.id } },
    update: {},
    create: { userId: q.userId, bonsaiId: params.id, token: nuevaLlave() },
  })
  return respuesta(request, enlace.token, params.id, q.userId)
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const q = await quien(params)
  if ("res" in q) return q.res
  const token = nuevaLlave()
  await prisma.enlaceCalendario.upsert({
    where: { userId_bonsaiId: { userId: q.userId, bonsaiId: params.id } },
    update: { token, createdAt: new Date() },
    create: { userId: q.userId, bonsaiId: params.id, token },
  })
  return respuesta(request, token, params.id, q.userId)
}
