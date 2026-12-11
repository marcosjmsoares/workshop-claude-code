// Página única do dashboard. Dono: líder (Fase 3 — integração das três seções).
import { Suspense } from "react";
import VendasSection from "@/sections/vendas";
import PricingSection from "@/sections/pricing";
import ClientesSection from "@/sections/clientes";
import { getDataset } from "@/lib/data";
import { fmtData } from "@/lib/format";

// Precisa ser literal (o Next.js analisa estaticamente). Manter igual a REVALIDATE_SECONDS em lib/data.ts.
export const revalidate = 300;

const NAV = [
  { id: "vendas", label: "Vendas & Receita" },
  { id: "pricing", label: "Pricing & Margem" },
  { id: "clientes", label: "Clientes & Comportamento" },
];

function Loading({ label }: { label: string }) {
  return <div className="h-64 animate-pulse rounded-xl border border-line bg-surface p-4 text-sm text-muted">Carregando {label}…</div>;
}

async function Periodo() {
  const { vendas, precoCompetidores } = await getDataset();
  let min = vendas[0].data_venda;
  let max = min;
  for (const v of vendas) {
    if (v.data_venda < min) min = v.data_venda;
    if (v.data_venda > max) max = v.data_venda;
  }
  const coleta = precoCompetidores[0]?.data_coleta;
  return (
    <p className="mt-2 text-sm text-secondary">
      Vendas de <strong className="text-primary">{fmtData(min)}</strong> a <strong className="text-primary">{fmtData(max)}</strong>
      {coleta && <> · preços de concorrentes coletados em {fmtData(coleta)}</>}
    </p>
  );
}

export default function Page() {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Visão executiva · Pricing & Vendas</p>
          <h1 className="mt-1 text-3xl font-semibold">Dashboard E-commerce</h1>
          <Suspense fallback={<p className="mt-2 text-sm text-muted">Carregando período…</p>}>
            <Periodo />
          </Suspense>
        </div>
      </header>

      <nav aria-label="Seções" className="sticky top-0 z-10 border-b border-line bg-page/90 backdrop-blur">
        <ul className="nav-scroll mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 text-sm sm:px-6">
          {NAV.map((n, i) => (
            <li key={n.id} className="shrink-0">
              <a href={`#${n.id}`} className="block rounded-lg px-3 py-1.5 text-secondary hover:bg-surface-2 hover:text-primary">
                <span className="text-muted">{i + 1}.</span> {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main className="mx-auto max-w-7xl space-y-16 px-4 py-10 sm:px-6">
        <Suspense fallback={<Loading label="Vendas" />}><VendasSection /></Suspense>
        <Suspense fallback={<Loading label="Pricing" />}><PricingSection /></Suspense>
        <Suspense fallback={<Loading label="Clientes" />}><ClientesSection /></Suspense>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-7xl space-y-1 px-4 py-6 text-xs text-muted sm:px-6">
          <p>Fonte: Supabase (tabelas vendas, produtos, clientes, preco_competidores), leitura somente no servidor; atualização a cada 5 min.</p>
          <p>Não há custo de produto na base: “margem” é proxy (captura de preço) e o cenário de margem bruta usa premissa explícita.</p>
          <p>20 vendas (R$ 4.240,01) referem produtos sem cadastro: entram na receita total e aparecem como “Sem cadastro”. Documentação em /docs.</p>
        </div>
      </footer>
    </>
  );
}
