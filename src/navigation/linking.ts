import { Linking } from 'react-native';
import type { LinkingOptions } from '@react-navigation/native';
import type { RootStackParamList } from './types';

/**
 * Deep link map for the `bookmytable://` scheme.
 *
 * - `bookmytable://reset-password?token=...` → ResetPassword (with token)
 * - `bookmytable://restaurant/:slug` → Home tab → RestaurantDetail
 * - `bookmytable://restaurant/:slug/menu` → Home tab → RestaurantMenu
 * - `bookmytable://restaurant/:slug/info` → Home tab → RestaurantInfo
 * - `bookmytable://explore?initialQuery=...` → Explore tab
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['bookmytable://'],
  config: {
    screens: {
      ResetPassword: 'reset-password',
      MainTabs: {
        screens: {
          HomeTab: {
            screens: {
              Home: '',
              RestaurantDetail: 'restaurant/:slug',
              RestaurantMenu: 'restaurant/:slug/menu',
              RestaurantInfo: 'restaurant/:slug/info',
            },
          },
          ExploreTab: {
            screens: {
              Explore: 'explore',
            },
          },
        },
      },
    },
  },
  async getInitialURL() {
    const url = await Linking.getInitialURL();
    return url;
  },
  subscribe(listener) {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      listener(url);
    });
    return () => subscription.remove();
  },
};
