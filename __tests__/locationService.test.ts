import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid } from 'react-native';
import {
  classifyPermissionResult,
  getCurrentPosition,
  LocationError,
} from '@/services/location/locationService';

const getCurrentPositionMock = Geolocation.getCurrentPosition as jest.Mock;

beforeEach(() => {
  getCurrentPositionMock.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('classifyPermissionResult', () => {
  const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
  const { GRANTED, DENIED, NEVER_ASK_AGAIN } = PermissionsAndroid.RESULTS;

  it('accepts either precise or approximate location', () => {
    expect(classifyPermissionResult({ [fine]: GRANTED, [coarse]: DENIED })).toBe('granted');
    expect(classifyPermissionResult({ [fine]: DENIED, [coarse]: GRANTED })).toBe('granted');
  });

  it('distinguishes a retryable denial from a permanently blocked permission', () => {
    expect(classifyPermissionResult({ [fine]: DENIED, [coarse]: DENIED })).toBe('denied');
    expect(
      classifyPermissionResult({ [fine]: NEVER_ASK_AGAIN, [coarse]: NEVER_ASK_AGAIN }),
    ).toBe('blocked');
    expect(classifyPermissionResult({ [fine]: DENIED, [coarse]: NEVER_ASK_AGAIN })).toBe(
      'blocked',
    );
  });
});

describe('getCurrentPosition', () => {
  it('returns the real coordinates reported by the geolocation library', async () => {
    getCurrentPositionMock.mockImplementationOnce((success: (position: unknown) => void) => {
      success({ coords: { latitude: 25.2138, longitude: 75.8648 } });
    });

    await expect(getCurrentPosition()).resolves.toEqual({
      latitude: 25.2138,
      longitude: 75.8648,
    });
  });

  it.each([
    [{ code: 1, message: 'Permission denied' }, 'permission_denied'],
    [{ code: 3, message: 'Timeout' }, 'timeout'],
    [
      { code: 2, message: 'Location not available (FusedLocationProvider/settings).' },
      'location_disabled',
    ],
    [
      { code: 2, message: 'Location not available (FusedLocationProvider/lastLocation).' },
      'unavailable',
    ],
    [{ code: 99, message: 'Unknown' }, 'unavailable'],
  ])('maps geolocation error %o to %s', async (error, reason) => {
    getCurrentPositionMock.mockImplementationOnce(
      (_success: (position: unknown) => void, failure: (err: unknown) => void) => {
        failure(error);
      },
    );

    await expect(getCurrentPosition()).rejects.toMatchObject({
      name: 'LocationError',
      reason,
    });
  });

  it('turns a synchronously throwing native module into a LocationError', async () => {
    getCurrentPositionMock.mockImplementationOnce(() => {
      throw new Error('native module unavailable');
    });

    await expect(getCurrentPosition()).rejects.toBeInstanceOf(LocationError);
  });

  it('rejects with a timeout error when the location callback never arrives', async () => {
    jest.useFakeTimers();
    getCurrentPositionMock.mockImplementationOnce(() => undefined);

    const promise = getCurrentPosition(1000);
    const assertion = expect(promise).rejects.toMatchObject({
      name: 'LocationError',
      reason: 'timeout',
    });
    // Flush the permission-check microtasks so the timeout timer is armed
    // before the fake clock is advanced.
    await Promise.resolve();
    await Promise.resolve();
    await jest.advanceTimersByTimeAsync(2500);
    await assertion;
  });
});
