export type AssetCategory = "Ações" | "FIIs" | "Criptomoedas" | "ETFs" | "Outros";

export interface Transaction {
  id: string;
  code: string;
  name: string;
  qty: number;
  price: number; // compra/venda: valor unitário; dividendo: valor total recebido
  date: string;
  type: "compra" | "venda" | "dividendo";
  category: AssetCategory;
  sector: string;
  dividendType?: "Dividendo" | "JSCP" | "Rendimento";
  status?: "Recebido" | "A Receber";
}

// Ativos negociados fora da B3: lançamentos e preços ficam em dólar.
const USD_ASSETS = new Set(["IVV"]);
export const isUsdAsset = (code: string) => USD_ASSETS.has(code.trim().toUpperCase());

export interface Position {
  code: string;
  name: string;
  category: AssetCategory;
  sector: string;
  qty: number;
  avgPrice: number; // R$
  currentPrice: number; // R$; igual ao preço médio quando não há cotação
  cost: number; // R$
  value: number; // R$
  hasQuote: boolean;
}

export interface PortfolioSummary {
  positions: Position[];
  value: number;
  cost: number;
  quotedCount: number;
  // Só posições com cotação: sem preço atual não há como saber ganho ou perda.
  unrealized: number;
  unrealizedPercent: number | null;
  realized: number;
  dividends: number;
  missingFx: string[]; // ativos em dólar fora dos totais por falta de câmbio
  oversold: string[]; // vendas maiores que a quantidade em carteira
}

const TYPE_ORDER = { compra: 0, venda: 1, dividendo: 2 };

export function summarizePortfolio(
  transactions: Transaction[],
  livePrices: Record<string, number>, // na moeda do ativo
  usdBrl: number | null
): PortfolioSummary {
  const books = new Map<string, { tx: Transaction; qty: number; cost: number; realized: number; dividends: number }>();
  const oversold = new Set<string>();

  const ordered = [...transactions].sort(
    (a, b) => a.date.localeCompare(b.date) || TYPE_ORDER[a.type] - TYPE_ORDER[b.type]
  );

  for (const tx of ordered) {
    const code = tx.code.toUpperCase();
    const book = books.get(code) ?? { tx, qty: 0, cost: 0, realized: 0, dividends: 0 };
    books.set(code, book);

    if (tx.type === "compra") {
      book.qty += tx.qty;
      book.cost += tx.qty * tx.price;
    } else if (tx.type === "venda") {
      if (tx.qty > book.qty + 1e-9) oversold.add(code);
      const sold = Math.min(book.qty, tx.qty);
      if (sold > 0) {
        const soldCost = (book.cost / book.qty) * sold;
        book.realized += sold * tx.price - soldCost;
        book.cost -= soldCost;
        book.qty -= sold;
        if (book.qty < 1e-9) { book.qty = 0; book.cost = 0; }
      }
    } else if (tx.status !== "A Receber") {
      book.dividends += tx.price;
    }
  }

  const summary: PortfolioSummary = {
    positions: [], value: 0, cost: 0, quotedCount: 0, unrealized: 0, unrealizedPercent: null,
    realized: 0, dividends: 0, missingFx: [], oversold: [...oversold]
  };
  let quotedCost = 0;

  for (const [code, book] of books) {
    const fx = isUsdAsset(code) ? usdBrl : 1;
    if (fx === null) {
      summary.missingFx.push(code);
      continue;
    }
    summary.realized += book.realized * fx;
    summary.dividends += book.dividends * fx;
    if (book.qty === 0) continue;

    const quote = livePrices[code];
    const hasQuote = typeof quote === "number";
    const cost = book.cost * fx;
    const value = hasQuote ? book.qty * quote * fx : cost;

    summary.positions.push({
      code, name: book.tx.name, category: book.tx.category, sector: book.tx.sector || "Outros",
      qty: book.qty, avgPrice: cost / book.qty, currentPrice: value / book.qty, cost, value, hasQuote
    });
    summary.value += value;
    summary.cost += cost;
    if (hasQuote) {
      summary.quotedCount += 1;
      summary.unrealized += value - cost;
      quotedCost += cost;
    }
  }

  if (quotedCost > 0) summary.unrealizedPercent = (summary.unrealized / quotedCost) * 100;
  return summary;
}
