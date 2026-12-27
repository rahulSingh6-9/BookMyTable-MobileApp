import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthOrigin = 'welcome' | 'browse';

/** Restaurant screens shared by the Home, Explore and Profile stacks. */
export type RestaurantStackParamList = {
  RestaurantDetail: { slug: string; discoveryId?: string };
  RestaurantMenu: { slug: string; name: string };
  RestaurantReviews: { restaurantId: string; name: string };
  RestaurantInfo: { slug: string; branchId?: string; name: string };
  Gallery: { images: string[]; index: number };
  BookTable: { slug: string; branchId: string; name: string };
  BookingDetail: { bookingId: string };
  AiChat: undefined;
};

export type HomeStackParamList = {
  Home: undefined;
} & RestaurantStackParamList;

export type ExploreMode = 'list' | 'nearby';

export type ExploreStackParamList = {
  Explore:
    | { initialQuery?: string; initialCuisine?: string; mode?: ExploreMode; requestId?: number }
    | undefined;
} & RestaurantStackParamList;

export type BookingsStackParamList = {
  MyBookings: undefined;
  BookingDetail: { bookingId: string };
};

export type ProfileStackParamList = {
  Profile: undefined;
} & RestaurantStackParamList;

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  ExploreTab: NavigatorScreenParams<ExploreStackParamList> | undefined;
  BookingsTab: NavigatorScreenParams<BookingsStackParamList> | undefined;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

export type RootStackParamList = {
  Welcome: undefined;
  Login: { origin?: AuthOrigin } | undefined;
  Signup: { origin?: AuthOrigin } | undefined;
  ForgotPassword: undefined;
  ResetPassword: { token?: string } | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
