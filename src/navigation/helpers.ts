import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RestaurantStackParamList, RootStackParamList } from './types';

/** Navigation prop for the root stack (Login, Signup, Welcome, MainTabs…). */
export function useRootNavigation(): NativeStackNavigationProp<RootStackParamList> {
  return useNavigation<NativeStackNavigationProp<RootStackParamList>>();
}

/**
 * Navigation prop for screens registered in the Home / Explore / Profile
 * stacks. Includes root routes because nested navigate actions bubble to the
 * parent navigator (e.g. opening Login from a restaurant screen).
 */
export function useRestaurantNavigation(): NativeStackNavigationProp<
  RestaurantStackParamList & RootStackParamList
> {
  return useNavigation<NativeStackNavigationProp<RestaurantStackParamList & RootStackParamList>>();
}
