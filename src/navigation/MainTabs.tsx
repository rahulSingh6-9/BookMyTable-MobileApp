import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarCheck, Compass, Home, UserRound, type LucideIcon } from 'lucide-react-native';
import { layout, spacing, useTheme } from '@/theme';
import type {
  BookingsStackParamList,
  ExploreStackParamList,
  HomeStackParamList,
  MainTabParamList,
  ProfileStackParamList,
  RestaurantStackParamList,
} from './types';
import { HomeScreen } from '@/features/home/HomeScreen';
import { ExploreScreen } from '@/features/explore/ExploreScreen';
import { BookingsScreen } from '@/features/bookings/BookingsScreen';
import { BookTableScreen } from '@/features/bookings/BookTableScreen';
import { BookingDetailScreen } from '@/features/bookings/BookingDetailScreen';
import { AiChatScreen } from '@/features/ai/AiChatScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { RestaurantDetailScreen } from '@/features/restaurant/screens/RestaurantDetailScreen';
import { RestaurantMenuScreen } from '@/features/restaurant/screens/RestaurantMenuScreen';
import { RestaurantReviewsScreen } from '@/features/restaurant/screens/RestaurantReviewsScreen';
import { RestaurantInfoScreen } from '@/features/restaurant/screens/RestaurantInfoScreen';
import { GalleryScreen } from '@/features/restaurant/screens/GalleryScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const ExploreStack = createNativeStackNavigator<ExploreStackParamList>();
const BookingsStack = createNativeStackNavigator<BookingsStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

const SCREEN_OPTIONS = { headerShown: false } as const;

/**
 * Restaurant detail, menu, reviews, info and gallery are registered inline in
 * each tab stack. React Navigation only accepts `Screen`, `Group` or
 * `Fragment` elements as direct navigator children, so these registrations
 * must NOT be wrapped in a custom `<RestaurantScreens />` component — doing so
 * throws "A navigator can only contain 'Screen', 'Group' or
 * 'React.Fragment'…" at runtime.
 */
function HomeStackNavigator() {
  return (
    <HomeStack.Navigator screenOptions={SCREEN_OPTIONS}>
      <HomeStack.Screen name="Home" component={HomeScreen} />
      <HomeStack.Screen name="RestaurantDetail" component={RestaurantDetailScreen} />
      <HomeStack.Screen name="RestaurantMenu" component={RestaurantMenuScreen} />
      <HomeStack.Screen name="RestaurantReviews" component={RestaurantReviewsScreen} />
      <HomeStack.Screen name="RestaurantInfo" component={RestaurantInfoScreen} />
      <HomeStack.Screen name="BookTable" component={BookTableScreen} />
      <HomeStack.Screen name="BookingDetail" component={BookingDetailScreen} />
      <HomeStack.Screen name="AiChat" component={AiChatScreen} />
      <HomeStack.Screen
        name="Gallery"
        component={GalleryScreen}
        options={{ animation: 'fade', presentation: 'fullScreenModal' }}
      />
    </HomeStack.Navigator>
  );
}

function ExploreStackNavigator() {
  return (
    <ExploreStack.Navigator screenOptions={SCREEN_OPTIONS}>
      <ExploreStack.Screen name="Explore" component={ExploreScreen} />
      <ExploreStack.Screen name="RestaurantDetail" component={RestaurantDetailScreen} />
      <ExploreStack.Screen name="RestaurantMenu" component={RestaurantMenuScreen} />
      <ExploreStack.Screen name="RestaurantReviews" component={RestaurantReviewsScreen} />
      <ExploreStack.Screen name="RestaurantInfo" component={RestaurantInfoScreen} />
      <ExploreStack.Screen name="BookTable" component={BookTableScreen} />
      <ExploreStack.Screen name="BookingDetail" component={BookingDetailScreen} />
      <ExploreStack.Screen name="AiChat" component={AiChatScreen} />
      <ExploreStack.Screen
        name="Gallery"
        component={GalleryScreen}
        options={{ animation: 'fade', presentation: 'fullScreenModal' }}
      />
    </ExploreStack.Navigator>
  );
}

function BookingsStackNavigator() {
  return (
    <BookingsStack.Navigator screenOptions={SCREEN_OPTIONS}>
      <BookingsStack.Screen name="MyBookings" component={BookingsScreen} />
      <BookingsStack.Screen name="BookingDetail" component={BookingDetailScreen} />
    </BookingsStack.Navigator>
  );
}

function ProfileStackNavigator() {
  return (
    <ProfileStack.Navigator screenOptions={SCREEN_OPTIONS}>
      <ProfileStack.Screen name="Profile" component={ProfileScreen} />
      <ProfileStack.Screen name="RestaurantDetail" component={RestaurantDetailScreen} />
      <ProfileStack.Screen name="RestaurantMenu" component={RestaurantMenuScreen} />
      <ProfileStack.Screen name="RestaurantReviews" component={RestaurantReviewsScreen} />
      <ProfileStack.Screen name="RestaurantInfo" component={RestaurantInfoScreen} />
      <ProfileStack.Screen name="BookTable" component={BookTableScreen} />
      <ProfileStack.Screen name="BookingDetail" component={BookingDetailScreen} />
      <ProfileStack.Screen name="AiChat" component={AiChatScreen} />
      <ProfileStack.Screen
        name="Gallery"
        component={GalleryScreen}
        options={{ animation: 'fade', presentation: 'fullScreenModal' }}
      />
    </ProfileStack.Navigator>
  );
}

const TAB_ICONS: Record<keyof MainTabParamList, LucideIcon> = {
  HomeTab: Home,
  ExploreTab: Compass,
  BookingsTab: CalendarCheck,
  ProfileTab: UserRound,
};

// Referencing the shared type here keeps the stack param lists aligned.
export type SharedRestaurantRoutes = keyof RestaurantStackParamList;

export function MainTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: layout.tabBarHeight + insets.bottom,
          paddingTop: spacing[2],
          paddingBottom: Math.max(insets.bottom, spacing[2]),
          elevation: 8,
        },
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ color, focused }) => {
          const Icon = TAB_ICONS[route.name];
          return (
            <View style={styles.iconWrap}>
              <Icon size={22} color={color} strokeWidth={focused ? 2.4 : 2} />
            </View>
          );
        },
      })}>
      <Tab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{ title: 'Home', tabBarButtonTestID: 'tab-home' }}
      />
      <Tab.Screen
        name="ExploreTab"
        component={ExploreStackNavigator}
        options={{ title: 'Explore', tabBarButtonTestID: 'tab-explore' }}
      />
      <Tab.Screen
        name="BookingsTab"
        component={BookingsStackNavigator}
        options={{ title: 'Bookings', tabBarButtonTestID: 'tab-bookings' }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileStackNavigator}
        options={{ title: 'Profile', tabBarButtonTestID: 'tab-profile' }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
