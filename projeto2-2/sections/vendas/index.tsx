// Seção Vendas & Receita. Dono: T2-vendas.
// Server Component: lê o dataset no servidor, agrega com funções puras (metrics.ts) e
// entrega arrays pequenos aos gráficos client. Toda a narrativa é gerada a partir dos dados
// e as conclusões são condicionais (limiares abaixo), nunca fixas no texto.
import { ChartCard, DataTable, Insight, KpiCard, KpiGrid, SectionHeader } from "@/components/ui";
import { getDataset } from "@/lib/data";
import { CANAL_LABEL, fmtBRL, fmtBRLCompact, fmtDec, fmtDeltaPct, fmtDiaMes, fmtInt, fmtPct } from "@/lib/format";
import { CanalChart } from "./charts/CanalChart";
import { DiaSemanaChart } from "./charts/DiaSemanaChart";
import { RankingBarChart } from "./charts/RankingBarChart";
import { ReceitaDiariaChart } from "./charts/ReceitaDiariaChart";
import {
  PERIODO_ENTRE,
  PERIODO_POS,
  PERIODO_PRE,
  SEM_CADASTRO,
  concentracaoTopN,
  diasFestivos,
  efeitoFestas,
  mixPorCanal,
  padraoSemanal,
  produtosCadastradosVendidos,
  rankingProdutos,
  receitaDiaria,
  receitaPorCategoria,
  receitaPorDiaSemana,
  resumoVendas,
  variabilidadeDiaria,
  variacao,
  vendasSemCadastro,
} from "./metrics";

/** Limiares da narrativa. */
const LIMIAR_DIFERENCA = 0.03; // abaixo disso, "próximos"
const LIMIAR_CONCENTRACAO = 0.25; // top 3 produtos ≥ 25% da receita → SKUs críticos
const CV_VOLUME_ESTAVEL = 0.05; // nº de vendas/dia com CV < 5% = volume estável

/** "A, B e C" */
const listaPt = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);

const DIA_NOME: Record<string, string> = {
  Seg: "Segunda-feira",
  Ter: "Terça-feira",
  Qua: "Quarta-feira",
  Qui: "Quinta-feira",
  Sex: "Sexta-feira",
  Sáb: "Sábado",
  Dom: "Domingo",
};
const diaNome = (d: string) => DIA_NOME[d] ?? d;

export default async function VendasSection() {
  const { vendas, produtos } = await getDataset();

  // --- métricas -----------------------------------------------------------
  const resumo = resumoVendas(vendas);
  const canais = mixPorCanal(vendas);
  const ecom = canais.find((c) => c.canal === "ecommerce")!;
  const loja = canais.find((c) => c.canal === "loja_fisica")!;
  const diaria = receitaDiaria(vendas);
  const { cvReceita, cvVendas } = variabilidadeDiaria(diaria);
  const categorias = receitaPorCategoria(vendas, produtos);
  const ranking = rankingProdutos(vendas, produtos);
  const nCadastrados = produtosCadastradosVendidos(ranking);
  const top10 = ranking.slice(0, 10);
  const orfaos = vendasSemCadastro(vendas, produtos);
  const festivos = diasFestivos(resumo.primeiroDia, resumo.ultimoDia);
  const semanaCompleta = receitaPorDiaSemana(vendas);
  const semanaSemFestas = receitaPorDiaSemana(vendas, festivos);
  const padrao = padraoSemanal(semanaCompleta, semanaSemFestas);
  const festas = efeitoFestas(vendas).filter((p) => p.dias > 0);

  // --- achados derivados ----------------------------------------------------
  const top3Prod = ranking.filter((p) => p.categoria !== SEM_CADASTRO).slice(0, 3);
  const shareTop3Prod = concentracaoTopN(top3Prod, 3);
  const lider = top3Prod[0];
  const catReais = categorias.filter((c) => c.nome !== SEM_CADASTRO);
  const top3Cat = catReais.slice(0, 3);
  const shareTop3Cat = concentracaoTopN(catReais, 3);

  const ecomLider = ecom.shareReceita >= 0.5;
  const canalLider = ecomLider ? ecom : loja;
  const canalOutro = ecomLider ? loja : ecom;
  const ticketLiderVsOutro = variacao(canalLider.ticketMedio, canalOutro.ticketMedio);

  const vendasDia = diaria.map((d) => d.vendas);
  const minVendasDia = vendasDia.length ? Math.min(...vendasDia) : 0;
  const maxVendasDia = vendasDia.length ? Math.max(...vendasDia) : 0;
  const volumeEstavel = diaria.length > 1 && cvVendas < CV_VOLUME_ESTAVEL && cvReceita >= 2 * cvVendas;

  const pre = festas.find((p) => p.nome === PERIODO_PRE);
  const entre = festas.find((p) => p.nome === PERIODO_ENTRE);
  const pos = festas.find((p) => p.nome === PERIODO_POS);
  const preVsPos = pre && pos ? variacao(pre.receitaMediaDia, pos.receitaMediaDia) : null;

  // Dia da semana: gráfico e média SEM os dias de festas; ignora dias sem ocorrência.
  const semanaGrafico = semanaSemFestas.filter((s) => s.ocorrencias > 0);
  const diasSemFestas = semanaGrafico.reduce((s, x) => s + x.ocorrencias, 0);
  const mediaSemFestas = diasSemFestas ? semanaGrafico.reduce((s, x) => s + x.receita, 0) / diasSemFestas : 0;
  const fracoCompleto = semanaCompleta
    .filter((s) => s.ocorrencias > 0)
    .reduce<(typeof semanaCompleta)[number] | null>((a, b) => (!a || b.receitaMediaDia < a.receitaMediaDia ? b : a), null);
  const cobreSemana = semanaSemFestas.every((s) => s.ocorrencias > 0);

  // --- textos ---------------------------------------------------------------
  const headline =
    `Vendemos ${fmtBRL(resumo.receita)} em ${resumo.dias} dias (${fmtBRLCompact(resumo.receitaMediaDia)}/dia). ` +
    `O ${CANAL_LABEL[canalLider.canal].toLowerCase()} trouxe ${fmtPct(canalLider.shareReceita)} da receita ` +
    `e os ${top3Prod.length} maiores de ${fmtInt(nCadastrados)} produtos cadastrados respondem por ${fmtPct(shareTop3Prod)} dela.`;

  const tituloDiario =
    `Receita gira em torno de ${fmtBRLCompact(resumo.receitaMediaDia)}/dia` +
    (preVsPos === null
      ? ""
      : Math.abs(preVsPos) < LIMIAR_DIFERENCA
        ? `; pré-Natal e pós-festas ficaram próximos (${fmtDeltaPct(preVsPos)})`
        : `; o pré-Natal rodou ${fmtDeltaPct(preVsPos)} vs o pós-festas`);

  const rodapeDiario = [
    festas.length ? `Média por dia — ${festas.map((p) => `${p.nome}: ${fmtBRL(p.receitaMediaDia)}`).join("; ")}.` : "",
    diaria.length > 1
      ? volumeEstavel
        ? `O nº de vendas é quase constante (${minVendasDia}–${maxVendasDia}/dia, CV ${fmtPct(cvVendas)}) enquanto a receita varia mais (CV ${fmtPct(cvReceita)}): a oscilação vem do ticket, não do volume.`
        : `Variação diária: receita CV ${fmtPct(cvReceita)}, nº de vendas CV ${fmtPct(cvVendas)} (${minVendasDia}–${maxVendasDia}/dia).`
      : "",
    diaria.length < 7 ? "Janela menor que 7 dias: sem média móvel." : "",
  ]
    .filter(Boolean)
    .join(" ");

  const tituloSemana = !cobreSemana
    ? "Janela curta demais para ler um padrão por dia da semana"
    : padrao.robusto && padrao.fraco
      ? `${diaNome(padrao.fraco.dia)} segue o dia mais fraco mesmo sem as festas: ${fmtDeltaPct(padrao.fraco.vsMedia)} vs a média`
      : fracoCompleto && padrao.fraco && fracoCompleto.dia !== padrao.fraco.dia
        ? `Sem padrão semanal robusto: a ${diaNome(fracoCompleto.dia).toLowerCase()} fraca era efeito dos feriados`
        : "Sem padrão semanal robusto fora das festas: diferenças pequenas entre os dias";

  const rodapeSemana = [
    festivos.length
      ? `Excluídos ${festivos.length} dias de festas (véspera, feriado e dia seguinte: ${festivos.map(fmtDiaMes).join(", ")}).`
      : "",
    festivos.length && fracoCompleto
      ? `Com eles, o dia mais fraco seria ${diaNome(fracoCompleto.dia).toLowerCase()} (${fmtDeltaPct(fracoCompleto.vsMedia)}).`
      : "",
    `Dias na amostra: ${semanaGrafico.map((s) => `${s.dia} ${s.ocorrencias}`).join(" · ")}. Comparamos a média por dia, não o total.`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section id="vendas" aria-labelledby="vendas-titulo" className="space-y-6">
      <SectionHeader id="vendas-titulo" eyebrow="01 · Vendas & Receita" title="Vendas & Receita" headline={headline} />

      <KpiGrid>
        <KpiCard
          label="Receita total"
          value={fmtBRL(resumo.receita)}
          delta={`${fmtBRLCompact(resumo.receitaMediaDia)}/dia em ${resumo.dias} dias`}
          formula="Σ quantidade × preco_unitario (vendas), inclui itens sem cadastro"
        />
        <KpiCard
          label="Nº de vendas"
          value={fmtInt(resumo.vendas)}
          delta={`${fmtInt(resumo.unidades)} unidades · ${fmtDec(resumo.unidadesPorVenda)} un./venda`}
          formula="count(vendas.id_venda) — 1 linha = 1 venda"
        />
        <KpiCard
          label="Ticket médio"
          value={fmtBRL(resumo.ticketMedio)}
          delta={`E-commerce ${fmtBRL(ecom.ticketMedio)} · Loja ${fmtBRL(loja.ticketMedio)}`}
          formula="Receita total ÷ nº de vendas (vendas)"
        />
        <KpiCard
          label="Participação do e-commerce"
          value={fmtPct(ecom.shareReceita)}
          delta={`${fmtPct(ecom.shareVendas)} das vendas`}
          formula="Receita com canal_venda = 'ecommerce' ÷ receita total (vendas)"
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          className="lg:col-span-2"
          title={tituloDiario}
          subtitle={`Receita diária e média móvel de 7 dias, ${fmtDiaMes(resumo.primeiroDia ?? "")} a ${fmtDiaMes(resumo.ultimoDia ?? "")}`}
          footnote={rodapeDiario || undefined}
        >
          <ReceitaDiariaChart
            data={diaria.map((d) => ({ dia: d.dia, receita: d.receita, mm7: d.mm7 }))}
            destaque={entre ? { de: entre.de, ate: entre.ate, rotulo: PERIODO_ENTRE } : undefined}
          />
        </ChartCard>

        <ChartCard
          title={`${listaPt(top3Cat.map((c) => c.nome))} somam ${fmtPct(shareTop3Cat)} da receita`}
          subtitle="Receita por categoria do produto"
          footnote={
            orfaos.vendas > 0
              ? `"${SEM_CADASTRO}": ${fmtInt(orfaos.vendas)} vendas (${fmtBRL(orfaos.receita)}) com id_produto inexistente na tabela produtos — mantidas na receita total.`
              : undefined
          }
        >
          <RankingBarChart
            data={categorias.map((c) => ({ id: c.nome, nome: c.nome, receita: c.receita }))}
            contexto={[SEM_CADASTRO]}
            larguraRotulo={96}
          />
        </ChartCard>

        <ChartCard
          title={`${top3Prod.length} de ${fmtInt(nCadastrados)} produtos cadastrados geram ${fmtPct(shareTop3Prod)} da receita`}
          subtitle="Top 10 produtos (SKUs) por receita"
          footnote={
            [
              lider ? `Líder: ${lider.rotulo} (${lider.categoria}), ${fmtPct(lider.share)} da receita sozinho.` : "",
              "Produtos com o mesmo nome são SKUs distintos (id, marca e preço diferentes): mostramos “Nome · Marca”.",
            ]
              .filter(Boolean)
              .join(" ")
          }
        >
          <RankingBarChart
            data={top10.map((p) => ({ id: p.id_produto, nome: p.rotulo, receita: p.receita }))}
            contexto={top10.filter((p) => p.categoria === SEM_CADASTRO).map((p) => p.id_produto)}
            larguraRotulo={160}
          />
        </ChartCard>

        <ChartCard
          title={
            `${CANAL_LABEL[canalLider.canal]} faz ${fmtPct(canalLider.shareReceita)} da receita, ` +
            (Math.abs(ticketLiderVsOutro) < LIMIAR_DIFERENCA
              ? `com ticket parecido ao da ${CANAL_LABEL[canalOutro.canal].toLowerCase()}`
              : `com ticket ${fmtDeltaPct(ticketLiderVsOutro)} vs ${CANAL_LABEL[canalOutro.canal].toLowerCase()}`)
          }
          subtitle="Receita por canal de venda"
        >
          <CanalChart data={canais.map((c) => ({ canal: c.canal, receita: c.receita }))} />
          <div className="mt-3">
            <DataTable
              columns={[
                { key: "canal", label: "Canal" },
                { key: "receita", label: "Receita", align: "right" },
                { key: "vendas", label: "Vendas", align: "right" },
                { key: "ticket", label: "Ticket", align: "right" },
              ]}
              rows={canais.map((c) => ({
                canal: CANAL_LABEL[c.canal],
                receita: fmtBRL(c.receita),
                vendas: fmtInt(c.vendas),
                ticket: fmtBRL(c.ticketMedio),
              }))}
            />
          </div>
        </ChartCard>

        <ChartCard
          title={tituloSemana}
          subtitle={`Receita média por dia da semana${festivos.length ? ", sem os dias de festas" : ""} (total ÷ nº de dias)`}
          footnote={rodapeSemana}
        >
          <DiaSemanaChart
            data={semanaGrafico.map((s) => ({ dia: s.dia, receitaMediaDia: s.receitaMediaDia }))}
            media={mediaSemFestas}
            destaque={padrao.robusto && padrao.fraco ? padrao.fraco.dia : undefined}
          />
        </ChartCard>
      </div>

      <Insight>
        {lider && (
          <p>
            Os {top3Prod.length} maiores produtos ({listaPt(top3Prod.map((p) => p.rotulo))}) somam {fmtPct(shareTop3Prod)} da receita; uma ruptura
            só no líder tiraria até {fmtPct(lider.share)} do faturamento do período.{" "}
            {shareTop3Prod >= LIMIAR_CONCENTRACAO ? (
              <>
                <strong>Ação:</strong> tratar esses SKUs como críticos (estoque de segurança e monitoramento diário).
              </>
            ) : (
              <>A concentração é moderada: basta acompanhar o top 10 no relatório semanal.</>
            )}
          </p>
        )}
        <p className="mt-2">
          O {CANAL_LABEL[canalLider.canal].toLowerCase()} responde por {fmtPct(canalLider.shareReceita)} da receita, com ticket{" "}
          {fmtDeltaPct(ticketLiderVsOutro)} vs {CANAL_LABEL[canalOutro.canal].toLowerCase()}: vale avaliar priorizar o investimento nesse canal,
          o que precisa ser confirmado com o custo de aquisição (fora desta base).
          {volumeEstavel && (
            <>
              {" "}
              Como o volume diário é estável (CV {fmtPct(cvVendas)}), crescer passa por ticket: testar kits e frete grátis acima de{" "}
              {fmtBRL(Math.ceil(resumo.ticketMedio / 50) * 50)}.
            </>
          )}
        </p>
        <p className="mt-2">
          {padrao.robusto && padrao.fraco
            ? `${diaNome(padrao.fraco.dia)} é consistentemente o dia mais fraco (${fmtDeltaPct(padrao.fraco.vsMedia)} sem as festas): candidata a uma campanha dedicada.`
            : "Não há padrão semanal robusto fora das festas: não recomendamos ação por dia da semana até termos mais semanas de dados."}
          {pre && pos && preVsPos !== null && Math.abs(preVsPos) >= LIMIAR_DIFERENCA && (
            <>
              {" "}
              O pós-festas rodou {fmtDeltaPct(variacao(pos.receitaMediaDia, pre.receitaMediaDia))} vs o pré-Natal por dia: compare janeiro com
              janeiro, não com dezembro.
            </>
          )}
        </p>
      </Insight>
    </section>
  );
}
