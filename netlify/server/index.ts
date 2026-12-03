import type { Config, Context } from "@netlify/server";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { etiquetas, eventos } from "../../db/schema.ts";

type Usuario = { email: string; nome?: string };

const json = (data: unknown, status = 200) => Response.json(data, { status });

const limpar = (valor: unknown, max = 200) => String(valor ?? "").trim().slice(0, max);

// Valida o usuário logado no Netlify Identity a partir do cookie nf_jwt (ou header Authorization).
async function obterUsuario(req: Request, context: Context): Promise<Usuario | null> {
  const header = req.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : context.cookies.get("nf_jwt");
  if (!token) return null;

  const resposta = await fetch(new URL("/.netlify/identity/user", context.url), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resposta.ok) return null;
  const dados = await resposta.json();
  if (!dados?.email) return null;
  return { email: dados.email, nome: dados.user_metadata?.full_name };
}

function formatar(linha: typeof etiquetas.$inferSelect, historico: (typeof eventos.$inferSelect)[]) {
  return {
    codigo: linha.codigo,
    descricao: linha.descricao,
    destino: linha.destino,
    ultimoLocal: linha.ultimoLocal,
    criadoPor: linha.criadoPor,
    criadoEm: linha.criadoEm,
    atualizadoEm: linha.atualizadoEm,
    historico: historico.map((e) => ({ acao: e.acao, operador: e.operador, dataHora: e.criadoEm })),
  };
}

function gerarCodigo() {
  const aleatorio = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `ETQ-${Date.now().toString().slice(-7)}${aleatorio}`;
}

export default async (req: Request, context: Context) => {
  const usuario = await obterUsuario(req, context);
  if (!usuario) return json({ erro: "Não autenticado" }, 401);

  const { pathname } = context.url;

  // GET /api/etiquetas — lista as etiquetas com a linha do tempo
  if (pathname === "/api/etiquetas" && req.method === "GET") {
    const lista = await db.select().from(etiquetas).orderBy(desc(etiquetas.criadoEm)).limit(500);
    const codigos = lista.map((e) => e.codigo);
    const historico = codigos.length
      ? await db.select().from(eventos).where(inArray(eventos.codigo, codigos)).orderBy(asc(eventos.criadoEm))
      : [];
    return json(lista.map((e) => formatar(e, historico.filter((h) => h.codigo === e.codigo))));
  }

  // POST /api/etiquetas — gera uma nova etiqueta
  if (pathname === "/api/etiquetas" && req.method === "POST") {
    const corpo = await req.json().catch(() => ({}));
    const operador = limpar(corpo.operador, 100) || usuario.nome || usuario.email;
    const codigo = gerarCodigo();
    const [criada] = await db
      .insert(etiquetas)
      .values({
        codigo,
        descricao: limpar(corpo.descricao) || "Volume Geral",
        destino: limpar(corpo.destino) || "Não informado",
        ultimoLocal: operador,
        criadoPor: usuario.email,
      })
      .returning();
    const [evento] = await db
      .insert(eventos)
      .values({ codigo, acao: "Gerada / Bipe de Saída", operador, usuarioEmail: usuario.email })
      .returning();
    return json(formatar(criada, [evento]), 201);
  }

  // POST /api/bipar — registra a leitura de uma etiqueta
  if (pathname === "/api/bipar" && req.method === "POST") {
    const corpo = await req.json().catch(() => ({}));
    const codigo = limpar(corpo.codigo, 60).toUpperCase();
    if (!codigo) return json({ erro: "Código não informado" }, 400);
    const operador = limpar(corpo.operador, 100) || usuario.nome || usuario.email;

    const [atualizada] = await db
      .update(etiquetas)
      .set({ ultimoLocal: operador, atualizadoEm: sql`now()` })
      .where(eq(etiquetas.codigo, codigo))
      .returning();
    if (!atualizada) return json({ erro: `Etiqueta ${codigo} não encontrada no sistema.` }, 404);

    await db.insert(eventos).values({ codigo, acao: "Bipado", operador, usuarioEmail: usuario.email });
    return json({ codigo, operador, dataHora: atualizada.atualizadoEm });
  }

  return json({ erro: "Rota não encontrada" }, 404);
};

export const config: Config = { path: "/api/*" };
