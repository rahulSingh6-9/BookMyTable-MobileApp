/** Formats a number using Indian digit grouping (e.g. 125000 -> "1,25,000"). */
export function formatIndianNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  const rounded = Math.round(value * 100) / 100;
  const sign = rounded < 0 ? '-' : '';
  const [whole = '0', decimal = '00'] = Math.abs(rounded).toFixed(2).split('.');
  let grouped: string;
  if (whole.length <= 3) {
    grouped = whole;
  } else {
    const lastThree = whole.slice(-3);
    const rest = whole.slice(0, -3);
    grouped = `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
  }
  const trimmedDecimal = decimal.replace(/0+$/, '');
  return `${sign}${grouped}${trimmedDecimal ? `.${trimmedDecimal}` : ''}`;
}

/** Formats an amount as Indian rupees, e.g. `₹1,250`. Returns `—` for missing values. */
export function formatCurrency(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) {
    return '—';
  }
  return `₹${formatIndianNumber(Number(value))}`;
}

/** Formats a distance in metres as "850 m" or "1.2 km". */
export function formatDistance(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters) || meters < 0) {
    return '';
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = meters / 1000;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

/** Formats an average rating with one decimal, e.g. 4 -> "4.0". */
export function formatRating(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) {
    return '0.0';
  }
  return Number(value).toFixed(1);
}

export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) {
    return '0';
  }
  return formatIndianNumber(Number(value));
}

/** Joins up to `max` cuisines with a middle dot, adding "+N" when truncated. */
export function joinCuisines(cuisines: string[] | null | undefined, max = 2): string {
  const list = (cuisines ?? []).map(c => c.trim()).filter(Boolean);
  if (!list.length) {
    return '';
  }
  if (list.length <= max) {
    return list.join(' · ');
  }
  return `${list.slice(0, max).join(' · ')} +${list.length - max}`;
}

/** e.g. "₹1,200 for two" (omits when cost is missing). */
export function formatCostForTwo(cost: number | null | undefined): string {
  if (cost == null || !Number.isFinite(Number(cost)) || Number(cost) <= 0) {
    return '';
  }
  return `${formatCurrency(Number(cost))} for two`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : plural ?? `${singular}s`;
}
