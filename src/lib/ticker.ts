const YAHOO_SCREENER =
  'https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?formatted=true&lang=en-US&region=US&scrIds=most_actives&count=50';
const YAHOO_SCREENER_FALLBACK =
  'https://query2.finance.yahoo.com/v1/finance/screener/predefined/saved?formatted=true&lang=en-US&region=US&scrIds=most_actives&count=50';
const POLYMARKET_MARKETS =
  'https://gamma-api.polymarket.com/markets?closed=false&active=true&order=volume24hr&ascending=false&limit=100';

const FETCH_MS = 8000;
const USER_AGENT = '4thand10.com ticker (https://4thand10.com)';

export type StockItem = {
  symbol: string;
  changePct: number;
};

export type MarketItem = {
  label: string;
  priceCents: number;
  changeCents: number | null;
};

export type TickerPayload = {
  updatedAt: string;
  stocks: StockItem[];
  prediction: MarketItem[];
  sports: MarketItem[];
  sources: {
    stocks?: 'Yahoo Finance';
    prediction?: 'Polymarket';
    sports?: 'Polymarket';
  };
};

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null;
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function rawNumber(value: unknown): number | null {
  if (isRecord(value) && 'raw' in value) return finiteNumber(value.raw);
  return finiteNumber(value);
}

function parseJsonList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(FETCH_MS),
  });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return response.json();
}

export async function fetchStocks(): Promise<StockItem[]> {
  let data: unknown;
  try {
    data = await fetchJson(YAHOO_SCREENER);
  } catch {
    data = await fetchJson(YAHOO_SCREENER_FALLBACK);
  }

  const finance = isRecord(data) ? data.finance : undefined;
  const results = isRecord(finance) && Array.isArray(finance.result) ? finance.result : [];
  const quotes = results.flatMap((result) =>
    isRecord(result) && Array.isArray(result.quotes) ? result.quotes : [],
  );

  const ranked = quotes
    .map((quote) => {
      if (!isRecord(quote)) return null;
      const symbol = text(quote.symbol).toUpperCase();
      const changePct = rawNumber(quote.regularMarketChangePercent);
      if (!symbol || changePct === null) return null;
      return { symbol, changePct };
    })
    .filter((item): item is StockItem => item !== null)
    .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));

  const unique: StockItem[] = [];
  for (const item of ranked) {
    if (unique.some((existing) => existing.symbol === item.symbol)) continue;
    unique.push(item);
    if (unique.length === 3) break;
  }
  return unique;
}

function eventId(market: Json): string {
  const events = Array.isArray(market.events) ? market.events : [];
  const first = events.find((event) => isRecord(event));
  if (first && isRecord(first)) {
    return text(first.id) || text(first.slug) || text(first.ticker);
  }
  return text(market.id) || text(market.conditionId) || text(market.slug);
}

function eventTitle(market: Json): string {
  const events = Array.isArray(market.events) ? market.events : [];
  const first = events.find((event) => isRecord(event));
  if (first && isRecord(first)) {
    return text(first.title);
  }
  return '';
}

function shorten(label: string, max = 42): string {
  const clean = label.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max - 1);
  const atSpace = sliced.lastIndexOf(' ');
  return `${(atSpace >= 20 ? sliced.slice(0, atSpace) : sliced).trim()}…`;
}

function fitLabel(label: string, suffix: string, max = 44): string {
  const clean = label.replace(/\s+/g, ' ').trim();
  const end = suffix.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  if (end && clean.endsWith(end)) {
    const budget = max - end.length - 2;
    if (budget >= 12) {
      return `${shorten(clean.slice(0, clean.length - end.length).replace(/[:\s]+$/, ''), budget)}: ${end}`;
    }
    return shorten(end, max);
  }
  return shorten(clean, max);
}

function toCents(probability: number): number {
  return Math.round(probability * 100);
}

function toMarketItem(market: Json): MarketItem | null {
  const outcomes = parseJsonList(market.outcomes).map((item) => String(item));
  const prices = parseJsonList(market.outcomePrices).map((item) => finiteNumber(item));
  if (!outcomes.length || prices.length !== outcomes.length) return null;

  const pairs = outcomes
    .map((name, index) => {
      const price = prices[index];
      if (price === null || price < 0 || price > 1) return null;
      return { name, price, index };
    })
    .filter((item): item is { name: string; price: number; index: number } => item !== null);

  if (!pairs.length) return null;

  const yesNo = pairs.length === 2 && pairs[0].name === 'Yes' && pairs[1].name === 'No';
  const chosen = yesNo
    ? pairs[0]
    : [...pairs].sort((a, b) => b.price - a.price)[0];

  const dayChange = finiteNumber(market.oneDayPriceChange);
  let changeCents: number | null = null;
  if (dayChange !== null) {
    const signed = chosen.index === 0 ? dayChange : -dayChange;
    changeCents = Math.round(signed * 100);
  }

  const title = eventTitle(market);
  const group = text(market.groupItemTitle);
  const question = text(market.question);
  let label: string;
  let suffix = '';

  if (yesNo) {
    suffix = group && title && group.toLowerCase() !== title.toLowerCase() ? group : '';
    if (title && suffix) {
      label = `${title}: ${suffix}`;
    } else {
      label = group || title || question;
    }
  } else {
    suffix = chosen.name;
    if (title && chosen.name) {
      label = `${title}: ${chosen.name}`;
    } else {
      label = title || chosen.name || question;
    }
  }

  label = fitLabel(label, suffix);
  if (!label) return null;

  return {
    label,
    priceCents: toCents(chosen.price),
    changeCents,
  };
}

function isSportsMarket(market: Json): boolean {
  const kind = market.sportsMarketType;
  return typeof kind === 'string' && kind.trim() !== '';
}

function pickTopMarkets(markets: unknown, sports: boolean, limit = 3): MarketItem[] {
  if (!Array.isArray(markets)) return [];

  const seen = new Set<string>();
  const items: MarketItem[] = [];

  for (const entry of markets) {
    if (!isRecord(entry)) continue;
    if (isSportsMarket(entry) !== sports) continue;
    const id = eventId(entry) || `row-${items.length}`;
    if (seen.has(id)) continue;
    const item = toMarketItem(entry);
    if (!item) continue;
    seen.add(id);
    items.push(item);
    if (items.length === limit) break;
  }

  return items;
}

export async function fetchPolymarket(): Promise<{
  prediction: MarketItem[];
  sports: MarketItem[];
}> {
  const markets = await fetchJson(POLYMARKET_MARKETS);
  return {
    prediction: pickTopMarkets(markets, false),
    sports: pickTopMarkets(markets, true),
  };
}

/** Fetch live sources and re-rank all groups from scratch. Nothing is pinned for the day. */
export async function buildTicker(): Promise<TickerPayload> {
  const stocksResult = await Promise.allSettled([fetchStocks()]);
  const polyResult = await Promise.allSettled([fetchPolymarket()]);

  const stocks = stocksResult[0].status === 'fulfilled' ? stocksResult[0].value : [];
  const poly =
    polyResult[0].status === 'fulfilled'
      ? polyResult[0].value
      : { prediction: [] as MarketItem[], sports: [] as MarketItem[] };

  const sources: TickerPayload['sources'] = {};
  if (stocks.length) sources.stocks = 'Yahoo Finance';
  if (poly.prediction.length) sources.prediction = 'Polymarket';
  if (poly.sports.length) sources.sports = 'Polymarket';

  return {
    updatedAt: new Date().toISOString(),
    stocks,
    prediction: poly.prediction,
    sports: poly.sports,
    sources,
  };
}
