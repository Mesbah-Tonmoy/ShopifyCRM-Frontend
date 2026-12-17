/** A country and how many stores are in it (or clicked from it). */
export interface CountryCount {
  code: string;
  stores: number;
}

/**
 * Where each shade of the map starts. Counts are uneven (a few countries hold
 * most stores), so the steps grow; small totals get small steps.
 */
export const shadeSteps = (countries: CountryCount[]): number[] => {
  const most = Math.max(0, ...countries.map((country) => country.stores));
  if (most >= 100) return [1, 10, 40, 100];
  return most >= 12 ? [1, 3, 6, 12] : [1, 2, 3, 5];
};

/** 0 (none) to 4 (most). */
export const shadeOf = (count: number, steps: number[]) => steps.filter((from) => count >= from).length;
