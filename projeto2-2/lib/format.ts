// Formatadores pt-BR compartilhados. Dono: líder. Use SEMPRE estes — não crie Intl.NumberFormat nas seções.

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlCompact = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
const int = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const fmtBRL = (v: number) => brl.format(v);
export const fmtBRLCompact = (v: number) => brlCompact.format(v);
export const fmtInt = (v: number) => int.format(v);
export const fmtDec = (v: number) => dec1.format(v);
const dec2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 2 casas (ex.: índice de preço 1,07). Pedido T3-01. */
export const fmtDec2 = (v: number) => dec2.format(v);
/** recebe fração (0.123 => "12,3%") */
export const fmtPct = (v: number) => {
  const s = pct.format(v);
  return s.replace(/^-(0,0%)$/, "$1").replace(/^-/, "−");
};
/** recebe fração; inclui sinal (+12,3% / −4,0%) */
export const fmtDeltaPct = (v: number) => {
  const abs = pct.format(Math.abs(v));
  if (abs === pct.format(0)) return abs; // arredonda para zero: sem sinal
  return (v > 0 ? "+" : "−") + abs;
};

/** "2025-12-13T10:00:00" => "13/12" */
export const fmtDiaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** "2025-12-13T10:00:00" => "13/12/2025" */
export const fmtData = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** chave de dia "2025-12-13" (timestamps são sem timezone: NÃO usar new Date() para agrupar) */
export const diaKey = (iso: string) => iso.slice(0, 10);

export const CANAL_LABEL: Record<string, string> = { ecommerce: "E-commerce", loja_fisica: "Loja física" };
