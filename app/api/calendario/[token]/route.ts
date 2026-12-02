// GET /api/calendario/:llave.ics — el calendario de un Bonsai leído con el enlace privado (sin iniciar sesión).
// GET /api/calendario/:llave.ics?persona=mama — solo las Hojas de esa persona (un enlace por participante).
// En cada lectura se revisa que la persona dueña del enlace siga teniendo acceso: si la sacan del
// bonsai, su enlace deja de mostrar esos sprints.
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { disposicionLegible, nombreArchivo } from "@/lib/ics"
import { icsDeBonsai } from "@/lib/bonsaiIcs"

export const dynamic = "force-dynamic"

export async function GET(request: Request, { params }: { params: { token: string } }) {
  const token = params.token.replace(/\.ics$/i, "")
  const noEncontrado = () => NextResponse.json({ error: "Enlace no válido" }, { status: 404, headers: { "Cache-Control": "no-store" } })
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return noEncontrado()

  const enlace = await prisma.enlaceCalendario.findUnique({ where: { token } })
  if (!enlace) return noEncontrado()

  const u = new URL(request.url)
  // «?persona=tia-carmen»: solo las Hojas de esa persona (ver lib/responsables.ts)
  const persona = u.searchParams.get("persona")?.trim().toLowerCase() || undefined
  if (persona && !/^[a-z0-9-]{1,40}$/.test(persona)) return noEncontrado()
  const r = await icsDeBonsai(enlace.bonsaiId, enlace.userId, `${u.origin}/bonsais`, persona)
  if ("error" in r) return noEncontrado()
  return new NextResponse(r.ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": persona ? disposicionLegible("inline", r.nombre) : `inline; filename="${nombreArchivo(r.nombre)}"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  })
}
