export interface FrontierPoint {
  cost: number;
  score: number;
}

export function tier(price: number | null | undefined): string {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return 'unknown';
  if (price === 0) return 'free';
  if (price <= 10) return '10';
  if (price <= 30) return '30';
  if (price <= 100) return '100';
  return 'above';
}

export function cost(input: number, output: number, inputShare: number): number {
  return inputShare * input + (1 - inputShare) * output;
}

export function frontier<T extends FrontierPoint>(points: T[]): T[] {
  return points.filter(
    (point) =>
      !points.some(
        (other) =>
          other.cost <= point.cost &&
          other.score >= point.score &&
          (other.cost < point.cost || other.score > point.score),
      ),
  );
}
