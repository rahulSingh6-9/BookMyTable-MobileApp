import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { UtensilsCrossed } from 'lucide-react-native';
import { getRestaurantMenu } from '@/api/discovery.api';
import { qk } from '@/api/queryKeys';
import type { MenuItem } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';
import { formatCurrency } from '@/utils/format';
import type { RestaurantStackParamList } from '@/navigation/types';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { RemoteImage } from '@/components/ui/RemoteImage';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  getFoodKind,
  getMenuItemPrice,
  groupMenuItems,
  type MenuSection,
} from '../restaurantUtils';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'RestaurantMenu'>;

function FoodMark({ foodType }: { foodType?: string | null }) {
  const { colors } = useTheme();
  const kind = getFoodKind(foodType);
  if (kind === 'unknown') {
    return null;
  }
  const tone = kind === 'veg' ? colors.success : colors.destructive;
  return (
    <View accessibilityLabel={kind === 'veg' ? 'Vegetarian' : 'Non-vegetarian'} style={[styles.foodMark, { borderColor: tone }]}>
      <View style={[styles.foodMarkInner, { backgroundColor: tone }]} />
    </View>
  );
}

function MenuItemRow({ item }: { item: MenuItem }) {
  const { colors } = useTheme();
  const image = item.image ?? item.imageUrl ?? null;
  const price = getMenuItemPrice(item);
  const unavailable = item.isAvailable === false;
  const variants = (item.variants ?? []).filter(
    variant => variant && typeof variant.price === 'number' && variant.price > 0,
  );
  const description = item.description?.trim() || item.shortDescription?.trim() || '';
  const badges: string[] = [];
  if (item.isChefSpecial) {
    badges.push("Chef's special");
  }
  if (item.isRecommended) {
    badges.push('Recommended');
  } else if (item.isFeatured && !item.isChefSpecial) {
    badges.push('Featured');
  }

  return (
    <View
      testID={`menu-item-${item._id}`}
      style={[styles.itemRow, unavailable ? styles.itemUnavailable : null]}>
      <View style={styles.itemBody}>
        <View style={styles.itemTitleRow}>
          <FoodMark foodType={item.foodType} />
          <AppText variant="title" style={styles.itemName}>
            {item.name}
          </AppText>
        </View>

        {badges.length > 0 ? (
          <View style={styles.badgeRow}>
            {badges.map(label => (
              <Badge key={label} label={label} tone={label === "Chef's special" ? 'primary' : 'info'} />
            ))}
          </View>
        ) : null}

        {description ? (
          <AppText variant="caption" color={colors.mutedForeground}>
            {description}
          </AppText>
        ) : null}

        {price != null ? (
          <View style={styles.priceRow}>
            {typeof item.discountedPrice === 'number' &&
            item.discountedPrice > 0 &&
            typeof item.price === 'number' &&
            item.price > item.discountedPrice ? (
              <AppText variant="caption" color={colors.mutedForeground} style={styles.strike}>
                {formatCurrency(item.price)}
              </AppText>
            ) : null}
            <AppText variant="price" color={colors.foreground}>
              {formatCurrency(price)}
            </AppText>
          </View>
        ) : (
          <AppText variant="caption" color={colors.mutedForeground}>
            Price on request
          </AppText>
        )}

        {variants.length > 1 ? (
          <View style={styles.variantList}>
            {variants.map((variant, index) => (
              <AppText
                key={`${variant.name ?? 'variant'}_${index}`}
                variant="caption"
                color={colors.mutedForeground}>
                {variant.name ? `${variant.name}: ` : ''}
                {formatCurrency(variant.price)}
              </AppText>
            ))}
          </View>
        ) : null}

        {(item.addons ?? []).length > 0 ? (
          <AppText variant="caption" color={colors.mutedForeground}>
            Add-ons:{' '}
            {(item.addons ?? [])
              .filter(addon => addon && addon.name)
              .map(addon =>
                typeof addon.price === 'number' && addon.price > 0
                  ? `${addon.name} (+${formatCurrency(addon.price)})`
                  : addon.name,
              )
              .join(', ')}
          </AppText>
        ) : null}

        {unavailable ? (
          <Badge label="Currently unavailable" tone="warning" style={styles.unavailableBadge} />
        ) : null}
      </View>

      {image ? (
        <RemoteImage uri={image} style={styles.itemImage} accessibilityLabel={item.name} />
      ) : null}
    </View>
  );
}

export function RestaurantMenuScreen({ navigation, route }: Props) {
  const { slug, name } = route.params;
  const { colors } = useTheme();

  const menuQuery = useQuery({
    queryKey: qk.menu(slug),
    queryFn: () => getRestaurantMenu(slug),
    staleTime: 5 * 60_000,
  });

  const sections = useMemo(() => groupMenuItems(menuQuery.data), [menuQuery.data]);
  const itemCount = useMemo(
    () => sections.reduce((total, section) => total + section.data.length, 0),
    [sections],
  );

  const header = (
    <ScreenHeader
      title="Menu"
      subtitle={name}
      onBack={() => navigation.goBack()}
      testID="menu-header"
    />
  );

  if (menuQuery.isPending) {
    return (
      <Screen testID="restaurant-menu-screen">
        {header}
        <View style={styles.loadingBody} testID="menu-loading">
          {[0, 1].map(group => (
            <View key={group} style={styles.loadingGroup}>
              <Skeleton width={150} height={20} />
              <Card padded style={styles.loadingCard}>
                <View style={styles.loadingRow}>
                  <Skeleton width={120} height={18} />
                  <Skeleton width={80} height={16} />
                </View>
                <Skeleton width="85%" height={14} />
                <View style={styles.loadingRow}>
                  <Skeleton width={110} height={18} />
                  <Skeleton width={80} height={16} />
                </View>
                <Skeleton width="70%" height={14} />
              </Card>
            </View>
          ))}
        </View>
      </Screen>
    );
  }

  if (menuQuery.isError) {
    return (
      <Screen testID="restaurant-menu-screen">
        {header}
        <View style={styles.stateWrap} testID="menu-error">
          <ErrorState
            error={menuQuery.error}
            title="Couldn't load the menu"
            onRetry={() => {
              void menuQuery.refetch();
            }}
          />
        </View>
      </Screen>
    );
  }

  if (itemCount === 0) {
    return (
      <Screen testID="restaurant-menu-screen">
        {header}
        <View style={styles.stateWrap} testID="menu-empty">
          <EmptyState
            icon={UtensilsCrossed}
            title="No menu items yet"
            message={`${name} hasn't published its menu on BookMyTable yet. Check back later.`}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen testID="restaurant-menu-screen">
      {header}
      <SectionList<MenuItem, MenuSection>
        sections={sections}
        keyExtractor={(item, index) => item._id ?? `${index}`}
        stickySectionHeadersEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <AppText variant="caption" color={colors.mutedForeground} style={styles.listIntro}>
            {itemCount} {itemCount === 1 ? 'dish' : 'dishes'} across {sections.length}{' '}
            {sections.length === 1 ? 'section' : 'sections'}. Prices are in Indian rupees.
          </AppText>
        }
        renderSectionHeader={({ section }) => (
          <View
            testID={`menu-section-${section.key}`}
            style={[styles.sectionHeader, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
            <AppText variant="h3">{section.title}</AppText>
            {section.description ? (
              <AppText variant="caption" color={colors.mutedForeground}>
                {section.description}
              </AppText>
            ) : null}
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.itemWrap}>
            <Card padded style={styles.itemCard}>
              <MenuItemRow item={item} />
            </Card>
          </View>
        )}
        ItemSeparatorComponent={ItemSeparator}
        SectionSeparatorComponent={SectionSeparator}
        ListFooterComponent={<View style={{ height: spacing[8] }} />}
      />
    </Screen>
  );
}

function ItemSeparator() {
  return <View style={{ height: spacing[3] }} />;
}

function SectionSeparator() {
  return <View style={{ height: spacing[2] }} />;
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[8],
  },
  listIntro: {
    marginTop: spacing[1],
    marginBottom: spacing[2],
  },
  sectionHeader: {
    paddingTop: spacing[4],
    paddingBottom: spacing[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing[3],
    gap: 2,
  },
  itemWrap: {
    paddingBottom: 0,
  },
  itemCard: {
    padding: spacing[4],
  },
  itemRow: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  itemUnavailable: {
    opacity: 0.6,
  },
  itemBody: {
    flex: 1,
    gap: spacing[1] + 2,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  itemName: {
    flex: 1,
  },
  itemImage: {
    width: 84,
    height: 84,
    borderRadius: radius.md,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[1] + 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  variantList: {
    gap: 2,
  },
  foodMark: {
    width: 15,
    height: 15,
    borderRadius: 3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodMarkInner: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  unavailableBadge: {
    marginTop: spacing[1],
  },
  loadingBody: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    gap: spacing[6],
  },
  loadingGroup: {
    gap: spacing[2],
  },
  loadingCard: {
    gap: spacing[3],
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stateWrap: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[5],
  },
});
