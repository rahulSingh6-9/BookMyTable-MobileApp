import { useEffect, useState } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

function computeOffline(state: NetInfoState): boolean {
  if (state.isConnected === false) {
    return true;
  }
  if (state.isInternetReachable === false) {
    return true;
  }
  return false;
}

/** True only when the device reports no connectivity or no internet route. */
export function useNetworkStatus(): { isOffline: boolean } {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = NetInfo.addEventListener(state => {
      if (active) {
        setIsOffline(computeOffline(state));
      }
    });
    NetInfo.fetch()
      .then(state => {
        if (active) {
          setIsOffline(computeOffline(state));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { isOffline };
}
