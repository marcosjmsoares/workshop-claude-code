// Seção Pricing & Margem. Dono: T3-pricing.
// Pergunta: estamos caros ou baratos vs mercado e quanto deixamos na mesa com descontos?
import { ChartCard, DataTable, Insight, KpiCard, KpiGrid, SectionHeader } from "@/components/ui";
import { getDataset } from "@/lib/data";
import { CANAL_LABEL, fmtBRL, fmtData, fmtDec, fmtDec2, fmtDeltaPct, fmtInt, fmtPct } from "@/lib/format";
import { ConcorrentesChart } from "./charts/ConcorrentesChart";
import { DescontoCategoriaChart } from "./charts/DescontoCategoriaChart";
import { DistribuicaoIndiceChart } from "./charts/DistribuicaoIndiceChart";
import { PosicionamentoCategoriaChart } from "./charts/PosicionamentoCategoriaChart";
import { LIMIAR_EXPOSICAO, LIMIAR_OPORTUNIDADE, computePricing } from "./metrics";

const listar = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);

export default async function PricingSection() {
  const ds = await getDataset();
  const m = computePricing(ds);

  // ---- narrativa gerada dos dados ----
  const snapshot = m.dataColeta.de ? fmtData(m.dataColeta.de) : "—";
  // Limiares da narrativa: só afirmamos um julgamento quando o dado sustenta.
  const PARIDADE_NARRATIVA = 0.03; // |índice ponderado − 1| < 3% => "perto da paridade"
  const descontoAbaixo = m.descontoPorPosicao.abaixo;
  const ganhoOpp = m.oportunidades.reduce((s, o) => s + o.ganhoPotencial, 0);
  const recOpp = m.oportunidades.reduce((s, o) => s + o.receita, 0);
  const oppPequena = m.desconto > 0 && ganhoOpp < 0.1 * m.desconto;
  const desvioPond = m.indicePonderado - 1;
  const tabelaNaParidade = Math.abs(desvioPond) < PARIDADE_NARRATIVA;

  const headline = `Contra a tabela de hoje, capturamos ${fmtPct(m.captura)} do preço: as vendas ficaram ${fmtBRL(
    m.desconto,
  )} abaixo da tabela atual (proxy de desconto)${
    m.shareDescontoAbaixo >= 0.5
      ? `, e ${fmtPct(m.shareDescontoAbaixo)} disso em produtos que já custavam menos que a média do mercado.`
      : m.shareDescontoAbaixo > 0
        ? `; ${fmtPct(m.shareDescontoAbaixo)} disso em produtos já abaixo da média do mercado.`
        : "."
  }`;

  const catVendidas = m.posicionamentoCategoria.filter((c) => c.receita > 0);
  const catSemVenda = m.posicionamentoCategoria.filter((c) => c.receita === 0);
  const maisCara = catVendidas[0];
  const maisBarata = catVendidas[catVendidas.length - 1];
  const amplitudeOk = catVendidas.every((c) => Math.abs(c.desvio) < 0.05);
  const tituloPosicionamento =
    maisCara && maisBarata
      ? amplitudeOk
        ? `Onde vendemos, estamos perto da paridade: de ${fmtDeltaPct(maisBarata.desvio)} (${maisBarata.categoria}) a ${fmtDeltaPct(maisCara.desvio)} (${maisCara.categoria})`
        : `${maisCara.categoria} é a categoria mais cara: ${fmtDeltaPct(maisCara.desvio)} vs a média do mercado`
      : "Posicionamento de preço por categoria";

  const mA = m.muitoAcima;
  const tituloDistribuicao =
    mA.produtos > 0
      ? `${fmtInt(mA.produtos)} produtos (${listar(mA.categorias)}) custam mais de 10% acima do mercado — ${
          mA.comVenda === 0 ? "e nenhum vendeu" : `só ${fmtInt(mA.comVenda)} venderam`
        }`
      : "Nenhum produto custa mais de 10% acima da média do mercado";

  const pcts = m.concorrentes.map((c) => c.pctMaisCaro);
  const tituloConcorrentes = pcts.length
    ? `Contra cada concorrente, somos mais caros em ${fmtPct(Math.min(...pcts))} a ${fmtPct(Math.max(...pcts))} dos produtos`
    : "Comparação com concorrentes";

  const tituloOportunidades = m.oportunidades.length
    ? `Subir a tabela dos ${fmtInt(m.oportunidades.length)} produtos mais baratos que o mercado renderia ${oppPequena ? "só " : ""}${fmtBRL(ganhoOpp)}`
    : "Nenhum produto vendido está muito abaixo do mercado";
  const notaMuitoAcima =
    mA.indiceMedio >= 1.9 && mA.indiceMedio <= 2.1
      ? `Índice médio desses produtos: ${fmtDec2(mA.indiceMedio)} — preço praticamente dobrado vs o mercado; vale revisar o cadastro.`
      : `Índice médio desses produtos: ${fmtDec2(mA.indiceMedio)}× o mercado.`;

  const acoes: string[] = [];
  if (m.desconto > 0 && descontoAbaixo >= 0.25 * m.desconto)
    acoes.push(
      `rever a política de desconto em produtos com índice abaixo de 1,00 (${fmtBRL(descontoAbaixo)} abaixo da tabela atual), confirmando antes com o histórico de tabela quanto disso foi desconto de fato`,
    );
  if (!tabelaNaParidade && desvioPond > 0) acoes.push("priorizar as categorias mais caras que o mercado na revisão de preço");
  if (mA.produtos > 0)
    acoes.push(
      `revisar o cadastro de ${listar(mA.categorias)} (${fmtInt(mA.produtos)} produtos a ${fmtDec2(mA.indiceMedio)}× o mercado, ${
        mA.comVenda === 0 ? "zero vendas" : `${fmtInt(mA.comVenda)} com venda`
      })`,
    );
  if (m.receitaExposta.share >= 0.3)
    acoes.push(
      `monitorar o menor preço do mercado: ${fmtPct(m.receitaExposta.share)} da receita vem de produtos mais de ${fmtPct(LIMIAR_EXPOSICAO)} acima dele`,
    );

  const c = m.cenario;
  const capCanal = m.capturaPorCanal.map((x) => `${CANAL_LABEL[x.canal] ?? x.canal} ${fmtPct(x.captura)}`).join(" · ");

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="space-y-6">
      <SectionHeader id="pricing-title" eyebrow="02 · Pricing & Margem" title="Pricing & Margem" headline={headline} />

      <KpiGrid>
        <KpiCard
          label="Captura de preço"
          value={fmtPct(m.captura)}
          delta={capCanal}
          formula="Σ(quantidade × preco_unitario) ÷ Σ(quantidade × preco_atual) · vendas ⨝ produtos"
        />
        <KpiCard
          label="Desconto vs tabela atual (proxy)"
          value={fmtBRL(m.desconto)}
          delta={`${fmtPct(m.shareDescontoAbaixo)} em produtos já abaixo do mercado`}
          deltaTone="down"
          formula="Σ quantidade × max(0, produtos.preco_atual − vendas.preco_unitario) · tabela de HOJE (sem histórico de tabela)"
        />
        <KpiCard
          label="Índice de preço vs mercado"
          value={fmtDec2(m.indicePonderado)}
          delta={`ponderado pela receita · média simples ${fmtDec2(m.indiceMedio)}${
            m.produtosSemVenda > 0 ? ` (${fmtDec2(m.indiceMedioComVenda)} sem os ${fmtInt(m.produtosSemVenda)} produtos sem venda` : ""
          }${m.produtosSemVenda > 0 && mA.produtos > 0 && mA.comVenda === 0 ? `, entre eles ${fmtInt(mA.produtos)} de ${listar(mA.categorias)} a ${fmtDec2(mA.indiceMedio)}×)` : m.produtosSemVenda > 0 ? ")" : ""}`}
          formula="Σ(receita × preco_atual ÷ média(preco_concorrente)) ÷ Σ receita · 1,00 = paridade"
        />
        <KpiCard
          label="Mais caros que o menor preço"
          value={fmtPct(m.pctMaisCaroQueMinimo)}
          delta={`${fmtBRL(m.receitaExposta.receita)} (${fmtPct(m.receitaExposta.share)} da receita) >${fmtPct(LIMIAR_EXPOSICAO)} acima do menor preço`}
          deltaTone="down"
          formula="% de produtos com preco_atual > min(preco_competidores.preco_concorrente)"
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          className="lg:col-span-2"
          title={`${fmtBRL(descontoAbaixo)} abaixo da tabela atual foram em produtos que já eram mais baratos que o mercado`}
          subtitle="Proxy de desconto (R$) vs tabela de hoje, por categoria, separado pela posição do produto vs média dos concorrentes"
          footnote={`Proxy = quantidade × (preço de tabela ATUAL − preço praticado), só quando positivo; reajustes de tabela posteriores à venda também entram. Vendas acima da tabela somaram ${fmtBRL(m.premio)} e não abatem o desconto.`}
        >
          <DescontoCategoriaChart data={m.descontoPorCategoria} />
        </ChartCard>

        <ChartCard
          title={tituloPosicionamento}
          subtitle="Preço de tabela vs média dos concorrentes, por categoria (ponderado pela receita)"
          footnote={
            catSemVenda.length
              ? `Fora do gráfico: ${catSemVenda
                  .map((x) => `${x.categoria} (${fmtInt(x.produtos)} produtos, ${fmtDeltaPct(x.desvio)}, ${x.receitaTotal === 0 ? "sem vendas" : "sem vendas de produtos com preço de concorrente"})`)
                  .join("; ")}.`
              : undefined
          }
        >
          <PosicionamentoCategoriaChart data={catVendidas.map((x) => ({ categoria: x.categoria, desvio: x.desvio }))} />
        </ChartCard>

        <ChartCard
          title={tituloDistribuicao}
          subtitle="Nº de produtos por faixa de preço de tabela vs média dos concorrentes (eixo em %)"
          footnote={mA.produtos > 0 ? notaMuitoAcima : undefined}
        >
          <DistribuicaoIndiceChart data={m.distribuicao} />
        </ChartCard>

        <ChartCard
          title={tituloConcorrentes}
          subtitle={`% dos produtos comparados em que nosso preço de tabela é maior · linha tracejada = 50% · coleta de ${snapshot}`}
          footnote={`Como o mais barato varia por produto, somos mais caros que o menor preço do mercado em ${fmtPct(
            m.pctMaisCaroQueMinimo,
          )} dos ${fmtInt(m.produtosComparados)} produtos.`}
        >
          <ConcorrentesChart data={m.concorrentes.map((x) => ({ concorrente: x.concorrente, pctMaisCaro: x.pctMaisCaro }))} />
        </ChartCard>

        <ChartCard
          title={tituloOportunidades}
          subtitle={`Produtos vendidos com tabela >${fmtPct(LIMIAR_OPORTUNIDADE)} abaixo da média do mercado (${fmtBRL(recOpp)} de receita)`}
          footnote="Ganho = quantidade vendida × (média do mercado − preço de tabela). Supõe volume constante."
        >
          <DataTable
            columns={[
              { key: "produto", label: "Produto" },
              { key: "indice", label: "Índice", align: "right" },
              { key: "receita", label: "Receita", align: "right" },
              { key: "ganho", label: "Ganho", align: "right" },
            ]}
            rows={m.oportunidades.slice(0, 6).map((o) => ({
              produto: (
                <span>
                  {o.nome}
                  <span className="block text-xs text-muted">{o.categoria}</span>
                </span>
              ),
              indice: fmtDec2(o.indice),
              receita: fmtBRL(o.receita),
              ganho: fmtBRL(o.ganhoPotencial),
            }))}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-2"
          title={`Cenário com premissa: se o custo fosse ${fmtPct(c.premissaCusto)} da tabela, o desconto consumiria ${fmtPct(
            c.descontoSobreMargem,
          )} da margem bruta`}
          subtitle="PREMISSA ilustrativa — o banco não tem custo; nada aqui é dado medido"
          footnote={`Custo (premissa) = ${fmtDec(c.premissaCusto * 100)}% × Σ quantidade × preco_atual. Margem sem desconto = margem + desconto concedido.`}
        >
          <DataTable
            columns={[
              { key: "item", label: "Item" },
              { key: "valor", label: "Valor", align: "right" },
              { key: "pct", label: "% da receita", align: "right" },
            ]}
            rows={[
              { item: "Receita praticada (vendas com cadastro)", valor: fmtBRL(c.receita), pct: fmtPct(1) },
              { item: "Custo — PREMISSA", valor: fmtBRL(c.custo), pct: fmtPct(c.receita ? c.custo / c.receita : 0) },
              { item: "Margem bruta estimada — PREMISSA", valor: fmtBRL(c.margem), pct: fmtPct(c.margemPct) },
              { item: "Margem se não houvesse desconto — PREMISSA", valor: fmtBRL(c.margemSemDesconto), pct: fmtPct(c.margemSemDescontoPct) },
            ]}
          />
        </ChartCard>
      </div>

      <Insight title="Leitura executiva · o que fazer">
        <p>
          {tabelaNaParidade
            ? `Onde vendemos, a tabela está perto da paridade (${fmtDec2(m.indicePonderado)}× a média do mercado). `
            : desvioPond > 0
              ? `Onde vendemos, a tabela está ${fmtDeltaPct(desvioPond)} vs a média do mercado: competitividade é o primeiro ponto. `
              : `Onde vendemos, a tabela está ${fmtDeltaPct(desvioPond)} vs a média do mercado: há espaço para subir preço. `}
          {`As vendas ficaram ${fmtBRL(m.desconto)} abaixo da tabela atual (proxy de desconto), ${fmtBRL(descontoAbaixo)} delas em produtos que já eram mais baratos que os concorrentes`}
          {m.oportunidades.length
            ? `; subir a tabela dos produtos abaixo do mercado renderia ${oppPequena ? "só " : ""}${fmtBRL(ganhoOpp)}.`
            : "."}
        </p>
        {acoes.length > 0 && (
          <p className="mt-2">
            <strong className="text-primary">Ação:</strong> {acoes.join("; ")}.
          </p>
        )}
        <p className="mt-2 text-xs text-muted">
          Notas: preços de concorrentes são um único snapshot ({snapshot}); preco_atual é o preço de tabela de hoje. {fmtInt(m.orfas.n)}{" "}
          vendas ({fmtBRL(m.orfas.receita)}) com produto sem cadastro ficam fora destas métricas por não terem preço de tabela —
          base: {fmtInt(m.vendasConsideradas)} vendas.
        </p>
      </Insight>
    </section>
  );
}
