export interface EuroRange {
  min: number | null;
  max: number | null;
}

export function parseEuroAmountRange(raw: string | null): EuroRange {
  if (!raw || !/(€|\beur\b)/i.test(raw)) {
    return { min: null, max: null };
  }

  const amounts = Array.from(raw.matchAll(/(\d+(?:[.,]\d+)?)\s*([kKmM])?/g))
    .map((match) => {
      const amount = Number(match[1].replace(",", "."));
      const unit = match[2]?.toLowerCase();
      const multiplier = unit === "m" || unit === "k" ? 1000 : 1;
      const euros = Math.round(amount * multiplier);
      return Number.isSafeInteger(euros) ? euros : null;
    })
    .filter((amount): amount is number => amount !== null);

  if (amounts.length === 0) {
    return { min: null, max: null };
  }

  return {
    min: Math.min(...amounts),
    max: Math.max(...amounts),
  };
}
