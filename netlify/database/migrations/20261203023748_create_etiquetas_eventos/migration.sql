CREATE TABLE "etiquetas" (
	"codigo" text PRIMARY KEY,
	"descricao" text NOT NULL,
	"destino" text NOT NULL,
	"ultimo_local" text NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eventos" (
	"id" serial PRIMARY KEY,
	"codigo" text NOT NULL,
	"acao" text NOT NULL,
	"operador" text NOT NULL,
	"usuario_email" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "eventos_codigo_idx" ON "eventos" ("codigo");--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_codigo_etiquetas_codigo_fkey" FOREIGN KEY ("codigo") REFERENCES "etiquetas"("codigo") ON DELETE CASCADE;