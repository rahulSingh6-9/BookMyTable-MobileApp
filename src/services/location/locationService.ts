import { Linking, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export type LocationErrorReason =
  | 'permission_denied'
  | 'permission_blocked'
  | 'timeout'
  | 'location_disabled'
  | 'unavailable';

export type PermissionOutcome = 'granted' | 'denied' | 'blocked';

export class LocationError extends Error {
  readonly reason: LocationErrorReason;

  constructor(reason: LocationErrorReason, message: string) {
    super(message);
    this.name = 'LocationError';
    this.reason = reason;
    Object.setPrototypeOf(this, LocationError.prototype);
  }
}

export interface Coords {
  latitude: number;
  longitude: number;
}

const MESSAGES = {
  denied:
    'Location permission was not granted. Tap "Use my current location" to allow access, or pick your city and area manually.',
  blocked:
    'Location permission is blocked. Open Settings > Apps > BookMyTable > Permissions > Location, choose "Allow", then try again.',
  disabled:
    'Location services are off. Turn on Location (GPS) in your device settings, then try again, or pick your city manually.',
  timeout:
    'Finding your location took too long. Make sure Location is on and try again.',
  unavailable:
    "We couldn't determine your location right now. Please try again or pick your city manually.",
} as const;

/**
 * Translates the result of `requestMultiple` into one of three outcomes:
 * - granted: fine or coarse location was allowed.
 * - blocked: Android will no longer show the permission dialog (permanently
 *   denied); the user must enable Location for the app in system settings.
 * - denied: the user dismissed/denied the prompt and can be asked again.
 */
export function classifyPermissionResult(result: Record<string, string>): PermissionOutcome {
  const fine = result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const coarse = result[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION];
  if (fine === PermissionsAndroid.RESULTS.GRANTED || coarse === PermissionsAndroid.RESULTS.GRANTED) {
    return 'granted';
  }
  if (
    fine === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ||
    coarse === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
  ) {
    return 'blocked';
  }
  return 'denied';
}

async function ensurePermission(): Promise<PermissionOutcome> {
  if (Platform.OS !== 'android') {
    return 'granted';
  }
  const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
  const [hasFine, hasCoarse] = await Promise.all([
    PermissionsAndroid.check(fine),
    PermissionsAndroid.check(coarse),
  ]);
  if (hasFine || hasCoarse) {
    return 'granted';
  }
  const result = await PermissionsAndroid.requestMultiple([fine, coarse]);
  return classifyPermissionResult(result);
}

/** Opens this app's Android settings page (used for permanently denied permission). */
export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Nothing else to offer if the device has no settings activity.
  }
}

/** Opens the system Location settings page (used when GPS/location is off). */
export async function openLocationSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      return;
    } catch {
      // Fall through to the app settings page below.
    }
  }
  await openAppSettings();
}

/**
 * Requests foreground location permission (if needed) and resolves the
 * device's current coordinates. Every failure maps to a LocationError with a
 * user-actionable reason so the UI can explain what to do next.
 */
export async function getCurrentPosition(timeoutMs = 10000): Promise<Coords> {
  let outcome: PermissionOutcome;
  try {
    outcome = await ensurePermission();
  } catch {
    outcome = 'denied';
  }
  if (outcome === 'blocked') {
    throw new LocationError('permission_blocked', MESSAGES.blocked);
  }
  if (outcome !== 'granted') {
    throw new LocationError('permission_denied', MESSAGES.denied);
  }

  return new Promise<Coords>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new LocationError('timeout', MESSAGES.timeout));
      }
    }, timeoutMs + 1500);

    const finish = (fn: () => void) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      fn();
    };

    try {
      Geolocation.getCurrentPosition(
        position => {
          finish(() =>
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            }),
          );
        },
        error => {
          const code = (error as { code?: number }).code;
          const detail = String((error as { message?: unknown }).message ?? '').toLowerCase();
          if (code === 1) {
            finish(() => reject(new LocationError('permission_denied', MESSAGES.denied)));
          } else if (code === 3) {
            finish(() => reject(new LocationError('timeout', MESSAGES.timeout)));
          } else if (
            code === 2 &&
            /(settings|no location provider|out of service|location services? (?:are|is) (?:off|disabled))/.test(
              detail,
            )
          ) {
            finish(() => reject(new LocationError('location_disabled', MESSAGES.disabled)));
          } else {
            finish(() => reject(new LocationError('unavailable', MESSAGES.unavailable)));
          }
        },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60000 },
      );
    } catch {
      finish(() => reject(new LocationError('unavailable', MESSAGES.unavailable)));
    }
  });
}
