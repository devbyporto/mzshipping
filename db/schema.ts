import { pgTable, serial, text, timestamp, index } from "drizzle-orm/pg-core";

export const etiquetas = pgTable("etiquetas", {
  codigo: text().primaryKey(),
  descricao: text().notNull(),
  destino: text().notNull(),
  ultimoLocal: text("ultimo_local").notNull(),
  criadoPor: text("criado_por").notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const eventos = pgTable(
  "eventos",
  {
    id: serial().primaryKey(),
    codigo: text()
      .notNull()
      .references(() => etiquetas.codigo, { onDelete: "cascade" }),
    acao: text().notNull(),
    operador: text().notNull(),
    usuarioEmail: text("usuario_email").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("eventos_codigo_idx").on(t.codigo)],
);
