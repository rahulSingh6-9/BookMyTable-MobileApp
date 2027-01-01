import React from 'react';
import { Animated } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
import { SplashOverlay } from '@/features/splash/SplashOverlay';
import { renderWithProviders } from '@/utils/test-utils/render';

describe('SplashOverlay', () => {
  let timingSpy: jest.SpyInstance;

  beforeEach(() => {
    timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: (callback?: (result: { finished: boolean }) => void) => {
            callback?.({ finished: true });
          },
          stop: jest.fn(),
        }) as unknown as ReturnType<typeof Animated.timing>,
    );
  });

  afterEach(() => {
    timingSpy.mockRestore();
  });

  it('holds the splash until the app is ready, then finishes its outro', () => {
    const onFinished = jest.fn();
    const { getByTestId, rerender } = renderWithProviders(
      <SplashOverlay
        ready={false}
        issue={null}
        retrying={false}
        onRetry={jest.fn()}
        onFinished={onFinished}
      />,
    );

    expect(getByTestId('brand-splash')).toBeTruthy();
    expect(getByTestId('splash-logo')).toBeTruthy();
    expect(onFinished).not.toHaveBeenCalled();

    rerender(
      <SplashOverlay
        ready
        issue={null}
        retrying={false}
        onRetry={jest.fn()}
        onFinished={onFinished}
      />,
    );

    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it('keeps retry and sign-out controls usable when bootstrap cannot reach the network', () => {
    const onRetry = jest.fn();
    const { getByTestId } = renderWithProviders(
      <SplashOverlay
        ready={false}
        issue="network"
        retrying={false}
        onRetry={onRetry}
        onFinished={jest.fn()}
      />,
    );

    expect(getByTestId('bootstrap-issue')).toBeTruthy();
    expect(getByTestId('bootstrap-signout')).toBeTruthy();
    fireEvent.press(getByTestId('bootstrap-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
