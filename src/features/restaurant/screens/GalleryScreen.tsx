import React, { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, X } from 'lucide-react-native';
import { useTheme } from '@/theme';
import type { RestaurantStackParamList } from '@/navigation/types';
import { BackButton } from '@/components/ui/BackButton';
import { RemoteImage } from '@/components/ui/RemoteImage';
import { AppText } from '@/components/ui/AppText';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'Gallery'>;

/**
 * Full-screen photo viewer: black canvas, horizontal paging starting at the
 * tapped photo, counter and close button. No download/zoom features yet.
 */
export function GalleryScreen({ navigation, route }: Props) {
  const { images: rawImages, index } = route.params;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const images = Array.isArray(rawImages) ? rawImages.filter(item => typeof item === 'string' && item.trim()) : [];
  const initialIndex = Math.max(0, Math.min(images.length - 1, Number.isFinite(index) ? Math.floor(index) : 0));
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const listRef = useRef<FlatList<string>>(null);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
      setActiveIndex(current => (current === next ? current : next));
    },
    [width],
  );

  const close = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const renderItem = useCallback(
    ({ item, index: itemIndex }: { item: string; index: number }) => (
      <View style={{ width, height }}>
        <RemoteImage
          uri={item}
          style={[styles.image, { backgroundColor: colors.black }]}
          resizeMode="contain"
          fallbackIcon={Camera}
          fallbackIconSize={48}
          accessibilityLabel={`Photo ${itemIndex + 1} of ${images.length}`}
        />
      </View>
    ),
    [width, height, images.length, colors.black],
  );

  return (
    <View style={styles.root} testID="gallery-screen">
      <StatusBar barStyle="light-content" />
      {images.length === 0 ? (
        <View style={styles.empty}>
          <Camera size={44} color={colors.mutedForeground} strokeWidth={1.5} />
          <AppText variant="body" color={colors.white} align="center">
            No photos to show.
          </AppText>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item, itemIndex) => `${itemIndex}_${item}`}
          getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
          initialScrollIndex={initialIndex}
          onMomentumScrollEnd={handleScroll}
          renderItem={renderItem}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
        />
      )}

      <View
        pointerEvents="box-none"
        style={[styles.topBar, { top: insets.top + 8 }]}>
        <View style={[styles.counterPill, { backgroundColor: colors.overlay }]}>
          <AppText variant="label" color={colors.white} weight="600">
            {images.length === 0 ? '0 / 0' : `${Math.min(activeIndex + 1, images.length)} / ${images.length}`}
          </AppText>
        </View>
        <BackButton
          icon={X}
          variant="glass"
          testID="gallery-close"
          accessibilityLabel="Close gallery"
          onPress={close}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },

  image: {
    width: '100%',
    height: '100%',
    borderRadius: 0,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
});
