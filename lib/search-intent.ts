export type SearchIntent = {
  tokens: string[];
  minPricePaise?: number;
  maxPricePaise?: number;
};

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "for",
  "find",
  "from",
  "i",
  "in",
  "me",
  "of",
  "on",
  "please",
  "price",
  "cost",
  "budget",
  "search",
  "show",
  "the",
  "to",
  "want",
  "website",
  "with",
]);

const SYNONYM_GROUPS = [
  ["shipping", "delivery", "deliver", "dispatch", "dispatches"],
  ["return", "returns", "refund", "refunds", "replacement", "replace"],
  ["contact", "help", "support", "reach"],
  ["category", "categories", "collection", "collections"],
  ["policy", "policies", "terms", "conditions"],
  ["payment", "payments", "pay", "checkout"],
  ["privacy", "personal", "data", "information"],
];

const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const word of group) {
    SYNONYMS.set(word, group.filter((candidate) => candidate !== word));
  }
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function parseRupees(value: string): number | undefined {
  const amount = Number(value.replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
    return undefined;
  }
  return Math.round(amount * 100);
}

export function parseSearchIntent(query = ""): SearchIntent {
  let remaining = query.trim();
  let minPricePaise: number | undefined;
  let maxPricePaise: number | undefined;

  const range = remaining.match(
    /\b(?:between|from)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:and|to|-)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)\b/i,
  ) ?? remaining.match(
    /\b([\d,]+(?:\.\d{1,2})?)\s*(?:-|to)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)\b/i,
  );
  if (range) {
    const first = parseRupees(range[1]);
    const second = parseRupees(range[2]);
    if (first !== undefined && second !== undefined) {
      minPricePaise = Math.min(first, second);
      maxPricePaise = Math.max(first, second);
      remaining = remaining.replace(range[0], " ");
    }
  }

  if (maxPricePaise === undefined) {
    const upperBound = remaining.match(
      /\b(under|below|less than|cheaper than|up to|upto|within|at most)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*(?:rupees|rs\.?|inr))?\b/i,
    );
    if (upperBound) {
      const amount = parseRupees(upperBound[2]);
      if (amount !== undefined) {
        maxPricePaise = /^(under|below|less than|cheaper than)$/i.test(
          upperBound[1],
        )
          ? Math.max(0, amount - 1)
          : amount;
        remaining = remaining.replace(upperBound[0], " ");
      }
    }
  }

  if (minPricePaise === undefined) {
    const lowerBound = remaining.match(
      /\b(over|above|more than|at least|from)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*(?:rupees|rs\.?|inr))?\b/i,
    );
    if (lowerBound) {
      const amount = parseRupees(lowerBound[2]);
      if (amount !== undefined) {
        minPricePaise = /^(over|above|more than)$/i.test(lowerBound[1])
          ? amount + 1
          : amount;
        remaining = remaining.replace(lowerBound[0], " ");
      }
    }
  }

  const currencyAmount = remaining.match(
    /(?:₹|\b(?:rs\.?|inr)\s*)([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (currencyAmount) {
    const amount = parseRupees(currencyAmount[1]);
    if (amount !== undefined) {
      minPricePaise = amount;
      maxPricePaise = amount;
      remaining = remaining.replace(currencyAmount[0], " ");
    }
  }

  const tokens = normalizeSearchText(remaining)
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token))
    .slice(0, 8);

  return { tokens, minPricePaise, maxPricePaise };
}

function editDistanceWithin(left: string, right: string, maximum: number) {
  if (Math.abs(left.length - right.length) > maximum) return false;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    let rowMinimum = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const cost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      const distance = Math.min(
        previous[rightIndex] + 1,
        current[rightIndex - 1] + 1,
        previous[rightIndex - 1] + cost,
      );
      current.push(distance);
      rowMinimum = Math.min(rowMinimum, distance);
    }
    if (rowMinimum > maximum) return false;
    previous = current;
  }

  return previous[right.length] <= maximum;
}

function isAdjacentTransposition(left: string, right: string) {
  if (left.length !== right.length) return false;
  const mismatches: number[] = [];
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) mismatches.push(index);
    if (mismatches.length > 2) return false;
  }
  return (
    mismatches.length === 2 &&
    mismatches[1] === mismatches[0] + 1 &&
    left[mismatches[0]] === right[mismatches[1]] &&
    left[mismatches[1]] === right[mismatches[0]]
  );
}

function tokenMatchScore(queryToken: string, words: string[]): number {
  const alternatives = [queryToken, ...(SYNONYMS.get(queryToken) ?? [])];
  let best = 0;

  for (const alternative of alternatives) {
    for (const word of words) {
      if (word === alternative) best = Math.max(best, 10);
      else if (
        word.startsWith(alternative) ||
        (word.length >= 3 && alternative.startsWith(word))
      ) {
        best = Math.max(best, 7);
      } else if (alternative.length >= 4) {
        const maximumDistance = alternative.length >= 8 ? 2 : 1;
        if (
          editDistanceWithin(alternative, word, maximumDistance) ||
          isAdjacentTransposition(alternative, word)
        ) {
          best = Math.max(best, 5);
        }
      }
    }
  }

  return best;
}

export function scoreSearchText(query: string, fields: string[]): number {
  const { tokens } = parseSearchIntent(query);
  if (!tokens.length) return 0;

  const normalizedFields = fields.map(normalizeSearchText).filter(Boolean);
  const words = [...new Set(normalizedFields.flatMap((field) => field.split(" ")))];
  let score = 0;

  for (const token of tokens) {
    const match = tokenMatchScore(token, words);
    if (!match) return 0;
    score += match;
  }

  const phrase = normalizeSearchText(tokens.join(" "));
  if (normalizedFields.some((field) => field.includes(phrase))) score += 8;
  return score;
}

export function matchesPriceIntent(
  pricePaise: number,
  intent: Pick<SearchIntent, "minPricePaise" | "maxPricePaise">,
): boolean {
  return (
    (intent.minPricePaise === undefined || pricePaise >= intent.minPricePaise) &&
    (intent.maxPricePaise === undefined || pricePaise <= intent.maxPricePaise)
  );
}
