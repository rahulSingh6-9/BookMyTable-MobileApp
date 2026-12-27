import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Replaces the whole navigation state with the signed-out Welcome entry. */
export function resetToWelcome(): void {
  if (!navigationRef.isReady()) {
    return;
  }
  navigationRef.resetRoot({
    index: 0,
    routes: [{ name: 'Welcome' }],
  });
}

/** Replaces the whole navigation state with MainTabs (Home tab). */
export function resetToMainTabs(): void {
  if (!navigationRef.isReady()) {
    return;
  }
  navigationRef.resetRoot({
    index: 0,
    routes: [{ name: 'MainTabs', params: { screen: 'HomeTab', params: { screen: 'Home' } } }],
  });
}
