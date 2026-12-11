// Seção Clientes & Comportamento. Dono: T4-clientes.
// Pergunta: quem compra, quão concentrada é a receita e como os clientes se comportam?
// Narrativa condicional aos dados (QA-02.02): adjetivos vêm de limiares documentados em kpis.md.
// LGPD (QA-02.01): só pseudônimos ("Cliente 71308b · M. S."), nunca o nome completo.
import { getDataset } from "@/lib/data";
import { ChartCard, DataTable, Insight, KpiCard, KpiGrid, SectionHeader } from "@/components/ui";
import { fmtBRL, fmtDec, fmtInt, fmtPct } from "@/lib/format";
import {
  amplitudeRelativa,
  categoriaPreferida,
  clientesAtivos,
  concentracao,
  frequencia,
  nivelConcentracao,
  omnicanal,
  porEstado,
  porSafra,
  receitaPorCliente,
  resumoPorCliente,
} from "./metrics";
import { ConcentracaoChart } from "./charts/ConcentracaoChart";
import { MixCanalChart } from "./charts/MixCanalChart";
import { SafraChart } from "./charts/SafraChart";
import { RankingHorizontalChart } from "./charts/RankingHorizontalChart";

const TOP_N = 10;
/** Limiares de texto (documentados em kpis.md). */
const SAFRA_PARECIDA = 0.2; // amplitude entre safras < 20% => "gastam parecido"
const ESTADO_DOMINANTE = 0.15; // maior estado ≥ 15% da receita => "concentra"
const FREQ_ATIPICA = 0.5; // > 1 compra a cada 2 dias por cliente => atípico para varejo B2C

export default async function ClientesSection() {
  const { clientes, vendas, produtos } = await getDataset();

  const resumo = resumoPorCliente(clientes, vendas, produtos);
  const ativos = clientesAtivos(resumo, 7);
  const rpc = receitaPorCliente(resumo);
  const freq = frequencia(resumo, vendas);
  const conc = concentracao(resumo, TOP_N);
  const omni = omnicanal(resumo);
  const estados = porEstado(resumo);
  const safras = porSafra(resumo);
  const prefs = categoriaPreferida(vendas, produtos);

  const nivel = nivelConcentracao(conc.shareTop, conc.shareIgual);
  const todosAtivos = ativos.cadastrados > 0 && ativos.ativos === ativos.cadastrados;
  const todosOmni = ativos.ativos > 0 && omni.grupos.ambos.clientes === ativos.ativos;
  const ampSafra = amplitudeRelativa(safras.map((s) => s.receitaPorCliente));
  const safraMax = safras.reduce<(typeof safras)[number] | undefined>((m, s) => (!m || s.receitaPorCliente > m.receitaPorCliente ? s : m), undefined);
  const safraMin = safras.reduce<(typeof safras)[number] | undefined>((m, s) => (!m || s.receitaPorCliente < m.receitaPorCliente ? s : m), undefined);
  const maiorEstado = estados[0];
  const maxClientesEstado = estados.reduce((m, e) => (e.clientes > m ? e.clientes : m), 0);
  const catTop = prefs[0];
  const freqAtipica = freq.diasJanela > 0 && freq.comprasPorCliente / freq.diasJanela > FREQ_ATIPICA;
  const nClientesRanking = conc.ranking.length;

  // Dados para os gráficos: só pseudônimo, e só para os top N.
  const pareto = conc.ranking.map((p) => ({
    rank: p.rank,
    rotulo: p.top ? `${p.rank}º · ${p.nome}` : `${p.rank}º cliente`,
    receita: p.receita,
    top: p.top,
  }));
  const topClientes = conc.ranking.slice(0, TOP_N).map((p) => {
    const r = resumo.find((x) => x.id_cliente === p.id_cliente);
    return {
      pos: `${p.rank}º`,
      nome: p.nome,
      receita: fmtBRL(p.receita),
      compras: fmtInt(r?.compras ?? 0),
      online: fmtPct(r && r.receita ? r.receitaEcommerce / r.receita : 0),
    };
  });

  // ---- Narrativa ----
  const fraseAtivacao = todosAtivos
    ? `Todos os ${fmtInt(ativos.cadastrados)} clientes cadastrados compraram na janela`
    : `${fmtInt(ativos.ativos)} de ${fmtInt(ativos.cadastrados)} clientes cadastrados (${fmtPct(ativos.taxaAtivacao)}) compraram na janela`;
  const fraseOmni = todosOmni ? ", todos nos dois canais," : `, ${fmtPct(omni.shareAmbos)} deles nos dois canais,`;
  const comparacao = `os ${TOP_N} maiores somam ${nivel === "pulverizada" ? "só " : ""}${fmtPct(conc.shareTop)} da receita (uma divisão igual daria ${fmtPct(conc.shareIgual)})`;
  const fraseConc =
    nivel === "pulverizada"
      ? ` e a receita é pulverizada: ${comparacao} e são precisos ${fmtInt(conc.clientesPara80)} clientes para chegar a 80% — o limite está no tamanho da base, não em dependência de poucos nomes.`
      : nivel === "moderada"
        ? ` e a receita tem concentração moderada: ${comparacao}; ${fmtInt(conc.clientesPara80)} clientes fazem 80% dela.`
        : ` e a receita é concentrada: ${comparacao} — depender de poucos clientes é o principal risco.`;
  const headline = `${fraseAtivacao}${fraseOmni}${fraseConc}`;

  const tituloPareto =
    nivel === "pulverizada"
      ? `Receita bem distribuída: o maior cliente gasta ${fmtDec(rpc.razaoMaxMin)}× o menor e os top ${TOP_N} ficam com ${fmtPct(conc.shareTop)}`
      : `Receita ${nivel === "moderada" ? "moderadamente concentrada" : "concentrada"}: os top ${TOP_N} ficam com ${fmtPct(conc.shareTop)} e o maior cliente sozinho com ${fmtPct(conc.maiorShare)}`;

  const tituloOmni = todosOmni
    ? `Todos os clientes são omnicanal; ${fmtInt(omni.entre60e90)} de ${fmtInt(ativos.ativos)} fazem 60–90% do gasto online`
    : `${fmtPct(omni.shareAmbos)} dos clientes compram nos dois canais; mediana de ${fmtPct(omni.shareEcomMediana)} do gasto online`;

  const tituloSafra =
    safraMax && safraMin && ampSafra < SAFRA_PARECIDA
      ? `Clientes antigos e novos gastam parecido: entre safras a diferença é de ${fmtPct(ampSafra)}`
      : safraMax && safraMin
        ? `A safra pesa no gasto: quem se cadastrou em ${safraMax.safra} gasta ${fmtPct(ampSafra)} mais que a safra ${safraMin.safra}`
        : "Gasto por safra de cadastro";

  const tituloEstado = !maiorEstado
    ? "Receita por estado"
    : maiorEstado.share < ESTADO_DOMINANTE
      ? `Base espalhada por ${fmtInt(estados.length)} estados; o maior (${maiorEstado.estado}) tem só ${fmtPct(maiorEstado.share)} da receita`
      : `${maiorEstado.estado} concentra ${fmtPct(maiorEstado.share)} da receita entre ${fmtInt(estados.length)} estados`;

  return (
    <section id="clientes" className="space-y-6">
      <SectionHeader id="clientes-topo" eyebrow="03 · Clientes & Comportamento" title="Clientes & Comportamento" headline={headline} />

      <KpiGrid>
        <KpiCard
          label="Clientes ativos"
          value={`${fmtInt(ativos.ativos)} de ${fmtInt(ativos.cadastrados)}`}
          delta={`${fmtInt(ativos.ativosRecentes)} compraram nos últimos ${ativos.janelaRecenteDias} dias`}
          formula="count(distinct vendas.id_cliente) ÷ count(clientes); recência = fim da janela − última data_venda"
        />
        <KpiCard
          label="Receita por cliente"
          value={fmtBRL(rpc.media)}
          delta={`mediana ${fmtBRL(rpc.mediana)} · maior/menor ${fmtDec(rpc.razaoMaxMin)}×`}
          formula={`Σ(vendas.quantidade × preco_unitario) ÷ clientes ativos (${fmtInt(freq.diasJanela)} dias)`}
        />
        <KpiCard
          label="Compras por cliente"
          value={fmtDec(freq.comprasPorCliente)}
          delta={`compra em ${fmtDec(freq.diasComCompraMedio)} de ${fmtInt(freq.diasJanela)} dias`}
          formula="count(vendas.id_venda) ÷ clientes ativos; dias = dias distintos (diaKey) com compra ÷ dias de calendário da janela"
        />
        <KpiCard
          label={`Participação dos top ${TOP_N}`}
          value={fmtPct(conc.shareTop)}
          delta={`maior cliente: ${fmtPct(conc.maiorShare)} da receita`}
          formula={`Σ receita dos ${TOP_N} maiores clientes ÷ Σ receita de todos (vendas)`}
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          className="lg:col-span-2"
          title={tituloPareto}
          subtitle={`Receita de cada um dos ${fmtInt(nClientesRanking)} clientes na janela de ${fmtInt(freq.diasJanela)} dias, do maior para o menor (R$)`}
          footnote={`${fmtInt(conc.clientesPara80)} de ${fmtInt(nClientesRanking)} clientes (${fmtPct(conc.clientesPara80 / Math.max(1, nClientesRanking))}) fazem 80% da receita. Pareto clássico seria ~20% dos clientes.`}
        >
          <ConcentracaoChart data={pareto} topN={TOP_N} />
        </ChartCard>

        <ChartCard
          title={tituloOmni}
          subtitle="Nº de clientes por faixa de participação do e-commerce no próprio gasto (eixo X em %)"
          footnote={`Só e-commerce: ${fmtInt(omni.grupos.so_ecommerce.clientes)} · só loja física: ${fmtInt(omni.grupos.so_loja.clientes)} · ambos: ${fmtInt(omni.grupos.ambos.clientes)} (${fmtBRL(omni.grupos.ambos.receita)}). Mediana online por cliente: ${fmtPct(omni.shareEcomMediana)}.`}
        >
          <MixCanalChart data={omni.histograma} />
        </ChartCard>

        <ChartCard
          title={catTop ? `${catTop.categoria} é a categoria nº 1 para ${fmtInt(catTop.clientes)} de ${fmtInt(ativos.ativos)} clientes` : "Categoria preferida por cliente"}
          subtitle="Nº de clientes cuja maior fatia de gasto está em cada categoria"
          footnote={`Em média cada cliente comprou em ${fmtDec(freq.categoriasMedias)} categorias cadastradas na janela. Na preferência, vendas sem produto cadastrado contam como "Sem cadastro".`}
        >
          <RankingHorizontalChart data={prefs.map((p) => ({ rotulo: p.categoria, valor: p.clientes }))} serie="Clientes" formato="int" larguraRotulo={96} />
        </ChartCard>

        <ChartCard
          className="self-start"
          title={tituloSafra}
          subtitle="Receita média por cliente na janela, por ano de cadastro (R$)"
          footnote={safras.map((s) => `${s.safra}: ${fmtInt(s.clientes)} clientes`).join(" · ")}
        >
          <SafraChart data={safras} />
        </ChartCard>

        <ChartCard
          title={tituloEstado}
          subtitle="Receita na janela por estado do cliente (R$)"
          footnote={maiorEstado ? `${maiorEstado.estado} lidera com ${fmtInt(maiorEstado.clientes)} clientes; nenhum estado tem mais de ${fmtInt(maxClientesEstado)}.` : undefined}
        >
          <RankingHorizontalChart data={estados.map((e) => ({ rotulo: e.estado, valor: e.receita }))} serie="Receita" formato="brl" />
        </ChartCard>

        <ChartCard
          className="lg:col-span-2"
          title={`Os ${TOP_N} maiores clientes somam ${fmtBRL(conc.topReceita)} na janela`}
          subtitle="Ranking por receita — clientes identificados por pseudônimo (id abreviado + iniciais), conforme LGPD"
        >
          <DataTable
            columns={[
              { key: "pos", label: "#" },
              { key: "nome", label: "Cliente (pseudônimo)" },
              { key: "receita", label: "Receita", align: "right" },
              { key: "compras", label: "Compras", align: "right" },
              { key: "online", label: "% online", align: "right" },
            ]}
            rows={topClientes}
          />
        </ChartCard>
      </div>

      <Insight>
        <p>
          {nivel === "pulverizada"
            ? `A carteira não depende de poucos clientes: nenhum passa de ${fmtPct(conc.maiorShare)} da receita.`
            : `A receita depende de um grupo pequeno: os top ${TOP_N} têm ${fmtPct(conc.shareTop)} e o maior cliente ${fmtPct(conc.maiorShare)}.`}{" "}
          {todosOmni
            ? `Todos compram nos dois canais, com o e-commerce como canal principal (mediana de ${fmtPct(omni.shareEcomMediana)} do gasto).`
            : `${fmtPct(omni.shareAmbos)} compram nos dois canais (mediana de ${fmtPct(omni.shareEcomMediana)} do gasto online).`}{" "}
          A base tem só {fmtInt(ativos.cadastrados)} clientes cadastrados e cada cliente ativo vale em média {fmtBRL(rpc.media)} na janela:
          crescer exige trazer clientes novos, além de reter os atuais — a janela de {fmtInt(freq.diasJanela)} dias não permite medir churn.
        </p>
        <p className="mt-2">
          <strong className="text-primary">Ação recomendada:</strong>{" "}
          {nivel === "pulverizada"
            ? "priorizar aquisição"
            : `criar um programa de relacionamento para os top ${TOP_N} e, em paralelo, investir em aquisição para diluir o risco`}
          , usando a loja física como ponto de cadastro
          {catTop ? ` e ${catTop.categoria} como porta de entrada (é a preferida de ${fmtPct(catTop.clientes / Math.max(1, ativos.ativos))} da base)` : ""}.
          {freqAtipica
            ? ` Antes, validar a natureza da base: ${fmtDec(freq.comprasPorCliente)} compras por cliente em ${fmtInt(freq.diasJanela)} dias é atípico para varejo B2C e sugere contas de revenda/empresas ou dados de teste.`
            : ""}
        </p>
      </Insight>
    </section>
  );
}
