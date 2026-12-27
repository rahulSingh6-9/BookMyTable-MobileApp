import { APP_CONFIG } from '@/config/appConfig';

export interface MapsTarget {
  latitude?: number | null;
  longitude?: number | null;
  name?: string;
  address?: string;
}

function isValidCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    !(latitude === 0 && longitude === 0)
  );
}

/**
 * Google Maps deep link (D4): coordinate search URL when coordinates are
 * known, otherwise a text search by name/address. No paid SDK or API key.
 */
export function buildGoogleMapsUrl(target: MapsTarget): string | null {
  const { latitude, longitude } = target;
  if (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    isValidCoordinate(latitude, longitude)
  ) {
    return `${APP_CONFIG.googleMapsSearchBaseUrl}${latitude},${longitude}`;
  }
  const query = [target.name, target.address]
    .map(part => (part ?? '').trim())
    .filter(Boolean)
    .join(', ');
  return query ? `${APP_CONFIG.googleMapsSearchBaseUrl}${encodeURIComponent(query)}` : null;
}
