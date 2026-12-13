export const REPORT_TYPES = ["daily", "weekly", "monthly"];
export const MARKETS = ["BR", "US", "CRYPTO"];
export const normalizeSymbol = (value) => String(value ?? "").trim().toUpperCase();
export function validSymbol(symbol, market) {
  return MARKETS.includes(market) && (market === "BR" ? /^[A-Z]{4}[0-9]{1,2}$/.test(symbol) : market === "US" ? /^[A-Z][A-Z.\-]{0,9}$/.test(symbol) : symbol === "BTC");
}
export function parseReport(input) {
  const x = typeof input === "string" ? JSON.parse(input) : input;
  if (!x || x.version !== 1 || !REPORT_TYPES.includes(x.type)) throw new Error("Versão ou tipo de relatório inválido.");
  const date = new Date(x.asOf);
  if (typeof x.asOf !== "string" || !Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 300000) throw new Error("Data de referência inválida.");
  const clean = (v, max, required = false) => {
    if (typeof v !== "string" || v.length > max || (required && !v.trim())) throw new Error("Campo de texto inválido.");
    return v.trim();
  };
  const sources = x.sources;
  if (!Array.isArray(sources) || sources.length > 30 || !sources.length) throw new Error("Informe ao menos uma fonte.");
  const checkedSources = sources.map(s => {
    const url = new URL(s.url);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("Fonte deve ser HTTPS.");
    return {title:clean(s.title,300,true),url:url.href.slice(0,2000),date:clean(s.date,40,true)};
  });
  if (!Array.isArray(x.assets) || x.assets.length > 40) throw new Error("Lista de ativos inválida.");
  const assets = x.assets.map(a => {
    const symbol = normalizeSymbol(a.symbol);
    if (!validSymbol(symbol,a.market)) throw new Error("Ticker ou mercado inválido.");
    return {symbol,market:a.market,thesis:clean(a.thesis,4000,true),pros:clean(a.pros,4000),cons:clean(a.cons,4000),risks:clean(a.risks,4000),invalidation:clean(a.invalidation,4000),valuation:clean(a.valuation,4000),dividends:clean(a.dividends,4000)};
  });
  const report = {version:1,type:x.type,asOf:date.toISOString(),summary:clean(x.summary,12000,true),limitations:clean(x.limitations,5000,true),assets,sources:checkedSources};
  if (new TextEncoder().encode(JSON.stringify(report)).length > 200000) throw new Error("Relatório excede 200 KB.");
  return report;
}
export function monthlyCdi(capital, annual, percentage=100, days=21) {
  if (![capital,annual,percentage,days].every(Number.isFinite) || capital<0 || annual<0 || percentage<0 || days<0) return null;
  return capital * (Math.pow(1+(Math.pow(1+annual/100,1/252)-1)*percentage/100,days)-1);
}
export function positionCost(transactions) {
  let quantity=0, cost=0;
  for (const tx of [...transactions].sort((a,b)=>String(a.date).localeCompare(String(b.date)))) {
    if (!Number.isFinite(tx.qty) || tx.qty<=0 || !Number.isFinite(tx.price) || tx.price<0) continue;
    if(tx.type==="compra"){quantity+=tx.qty;cost+=tx.qty*tx.price;}
    if(tx.type==="venda" && quantity>0){const sold=Math.min(quantity,tx.qty);cost-=cost/quantity*sold;quantity-=sold;if(quantity<1e-9){quantity=0;cost=0;}}
  }
  return {quantity,cost,average:quantity?cost/quantity:0};
}
