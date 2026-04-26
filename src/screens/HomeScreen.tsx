import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Image, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Location from 'expo-location';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { foodToDeal, formatRupiah, getFeaturedSeedPayload, resolveFeaturedDeal } from '@/lib/deals';
import { runConvexMutation, runConvexQuery } from '@/lib/convexClient';
import { distanceKm } from '@/lib/geo';
import { colors, radius, spacing } from '@/theme';
import type { Food, RestaurantDeal } from '@/types';

type Props = {
  navigation: any;
};

const filterChips = [
  { label: 'Semua', minDiscount: 0 },
  { label: 'Indonesia', minDiscount: 0, cuisine: 'indonesian' as const },
  { label: 'Western', minDiscount: 0, cuisine: 'western' as const },
  { label: 'Diskon 75%', minDiscount: 75 },
  { label: 'Diskon 65%', minDiscount: 65 },
  { label: 'Diskon 50%', minDiscount: 50 },
  { label: 'FREE FOOD', minDiscount: 0, freeOnly: true },
];

export function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedChip, setSelectedChip] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [deals, setDeals] = useState<RestaurantDeal[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [visibleIndoCount, setVisibleIndoCount] = useState(24);
  const [visibleWestCount, setVisibleWestCount] = useState(24);

  const selectedFilter = useMemo(() => {
    return filterChips.find((chip) => chip.label === selectedChip) ?? filterChips[0];
  }, [selectedChip]);

  const loadLocation = useCallback(async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') return;
      const pos = await Location.getCurrentPositionAsync({});
      setCurrentLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch {
      setCurrentLocation(null);
    }
  }, []);

  const loadDeals = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    try {
      try {
        await runConvexMutation('foods:seedFeaturedFoods', { items: getFeaturedSeedPayload() });
        await runConvexMutation('providers:seedDefault', {});
      } catch (error) {
        // Keep Home usable even if seed payload and backend validator are temporarily out of sync.
        console.warn('seedFeaturedFoods skipped:', error);
      }
      const foods = await runConvexQuery('foods:getFoods', { userType: user.type });
      const mapped = (foods as Food[]).map((food) => resolveFeaturedDeal(food) ?? foodToDeal(food));
      setDeals(mapped);
      setVisibleIndoCount(24);
      setVisibleWestCount(24);
      await loadLocation();
    } finally {
      setLoading(false);
    }
  }, [loadLocation, user]);

  useFocusEffect(
    useCallback(() => {
      loadDeals().catch(() => undefined);
    }, [loadDeals]),
  );

  const matchedDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return deals.filter((deal) => {
      if (selectedFilter.cuisine && deal.cuisine !== selectedFilter.cuisine) return false;
      if (!selectedFilter.cuisine && !selectedFilter.freeOnly && deal.discount < selectedFilter.minDiscount) return false;

      if (!q) return true;
      return (
        deal.name.toLowerCase().includes(q) ||
        deal.restaurantName.toLowerCase().includes(q) ||
        deal.area.toLowerCase().includes(q)
      );
    });

  }, [deals, searchQuery, selectedFilter]);

  const visibleDeals = useMemo(() => {
    const sorted = [...matchedDeals].sort((a, b) => {
      if (!currentLocation) return 0;
      const da = distanceKm(currentLocation.latitude, currentLocation.longitude, a.lat, a.lng);
      const db = distanceKm(currentLocation.latitude, currentLocation.longitude, b.lat, b.lng);
      return da - db;
    });

    return sorted;
  }, [currentLocation, matchedDeals]);

  const freeFoodDeals = useMemo(
    () => visibleDeals.filter((deal) => deal.isFreeFood),
    [visibleDeals],
  );

  const regularDeals = useMemo(
    () =>
      selectedFilter.freeOnly
        ? []
        : visibleDeals.filter((deal) => {
            if (deal.isFreeFood) return false;
            if (selectedFilter.cuisine && deal.cuisine !== selectedFilter.cuisine) return false;
            if (!selectedFilter.cuisine && deal.discount < selectedFilter.minDiscount) return false;
            return true;
          }),
    [visibleDeals, selectedFilter.cuisine, selectedFilter.freeOnly, selectedFilter.minDiscount],
  );

  const indonesianDeals = useMemo(() => regularDeals.filter((deal) => deal.cuisine === 'indonesian'), [regularDeals]);
  const westernDeals = useMemo(() => regularDeals.filter((deal) => deal.cuisine === 'western'), [regularDeals]);
  const visibleIndonesianDeals = useMemo(() => indonesianDeals.slice(0, visibleIndoCount), [indonesianDeals, visibleIndoCount]);
  const visibleWesternDeals = useMemo(() => westernDeals.slice(0, visibleWestCount), [visibleWestCount, westernDeals]);
  const visibleFreeFoodDeals = useMemo(() => freeFoodDeals.slice(0, 8), [freeFoodDeals]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadDeals();
    } finally {
      setRefreshing(false);
    }
  };

  const onDeleteDeal = useCallback((deal: RestaurantDeal) => {
    if (!user || user.type !== 'admin') return;

    Alert.alert('Hapus resto', `Hapus ${deal.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await runConvexMutation('foods:deleteFood', {
              foodId: deal._id,
              adminId: user._id,
            });
            setDeals((prev) => prev.filter((item) => item._id !== deal._id));
          } catch (error) {
            Alert.alert('Delete gagal', error instanceof Error ? error.message : 'Coba lagi.');
          }
        },
      },
    ]);
  }, [user]);

  const renderDealCard = (item: RestaurantDeal) => {
    const distanceLabel = currentLocation
      ? `${distanceKm(currentLocation.latitude, currentLocation.longitude, item.lat, item.lng).toFixed(1)} km`
      : item.area;

    const cuisineLabel = item.cuisine === 'indonesian' ? 'ID' : 'WEST';
    const cuisineName = item.cuisine === 'indonesian' ? 'Indonesian Food' : 'Western Food';
    const initials = item.restaurantName
      .split(' ')
      .slice(0, 2)
      .map((chunk) => chunk[0])
      .join('')
      .toUpperCase();

    return (
      <View style={styles.card} key={item._id}>
        <View style={styles.imageWrap}>
          <Image source={{ uri: item.imageUrl }} style={styles.image} resizeMode="cover" />
          <View style={styles.discountBadge}>
            <Text style={styles.discountBadgeText}>{item.isFreeFood ? 'FREE' : `-${item.discount}%`}</Text>
          </View>
          <View style={styles.timeBadge}>
            <Text style={styles.timeBadgeText}>Sampai {item.closingTime}</Text>
          </View>
        </View>

        <View style={styles.infoWrap}>
          <View style={styles.titleRow}>
            <Text style={styles.foodName}>{item.name}</Text>
            <View style={styles.ratingPill}>
              <Text style={styles.ratingText}>★ {item.rating.toFixed(1)}</Text>
            </View>
          </View>

          <View style={styles.brandRow}>
            <View style={styles.logoDot}>
              <Text style={styles.logoDotText}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.meta}>{item.restaurantName}</Text>
              <Text style={styles.meta}>{item.area} - {distanceLabel}</Text>
            </View>
            <View style={styles.cuisineBadge}>
              <Text style={styles.cuisineBadgeText}>{cuisineLabel}</Text>
            </View>
          </View>
          <Text style={styles.cuisineText}>{cuisineName}</Text>

          <View style={styles.priceRow}>
            <View style={{ flex: 1 }}>
              {!item.isFreeFood ? <Text style={styles.originalPrice}>{formatRupiah(item.originalPrice)}</Text> : null}
              <Text style={styles.finalPrice}>{item.isFreeFood ? 'GRATIS' : formatRupiah(item.finalPrice)}</Text>
            </View>

            {user?.type === 'admin' ? (
              <View style={styles.adminActionRow}>
                <TouchableOpacity style={styles.orderButton} onPress={() => navigation.navigate('Detail', { deal: item })}>
                  <Text style={styles.orderButtonText}>Pesan</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.homeDeleteButton} onPress={() => onDeleteDeal(item)}>
                  <Text style={styles.homeDeleteButtonText}>Delete</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.orderButton} onPress={() => navigation.navigate('Detail', { deal: item })}>
                <Text style={styles.orderButtonText}>Pesan</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <Screen>
      <View style={styles.container}>
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          contentContainerStyle={{ paddingBottom: 130 }}
          showsVerticalScrollIndicator={false}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {filterChips.map((chip) => {
              const selected = selectedChip === chip.label;
              return (
                <TouchableOpacity
                  key={chip.label}
                  style={[styles.filterChip, selected && styles.filterChipActive]}
                  onPress={() => setSelectedChip(chip.label)}
                >
                  <Text style={[styles.filterChipText, selected && styles.filterChipTextActive]}>{chip.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.sectionTitle}>Deals Malam Ini</Text>
          <Text style={styles.sectionSub}>{regularDeals.length} menu dari resto Indonesia & Western</Text>

          <View style={styles.quickActions}>
            {user?.type === 'admin' ? (
              <TouchableOpacity style={styles.adminEntryButton} onPress={() => navigation.navigate('Admin')}>
                <Text style={styles.adminEntryText}>Masuk Admin Panel</Text>
              </TouchableOpacity>
            ) : null}
            {user?.type === 'provider' ? (
              <TouchableOpacity style={styles.secondaryQuickButton} onPress={() => navigation.navigate('ProviderDashboard')}>
                <Text style={styles.secondaryQuickButtonText}>Provider Dashboard</Text>
              </TouchableOpacity>
            ) : null}
            {user?.type === 'admin' ? (
              <TouchableOpacity style={styles.secondaryQuickButton} onPress={() => navigation.navigate('ProviderScan')}>
                <Text style={styles.secondaryQuickButtonText}>Provider Scan QR</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={styles.secondaryQuickButton} onPress={() => navigation.navigate('Map')}>
              <Text style={styles.secondaryQuickButtonText}>Nearby Providers</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryQuickButton} onPress={() => navigation.navigate('Chatbot')}>
              <Text style={styles.secondaryQuickButtonText}>AI Chatbot</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari menu/resto/area"
            placeholderTextColor="#888"
            style={styles.searchInput}
          />

          {loading ? <Text style={styles.loadingText}>Memuat daftar restoran...</Text> : null}

          {user?.type !== 'individual' && freeFoodDeals.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.blockTitle}>FREE FOOD</Text>
              {visibleFreeFoodDeals.map(renderDealCard)}
              {freeFoodDeals.length > visibleFreeFoodDeals.length ? (
                <TouchableOpacity style={styles.loadMoreButton} onPress={() => setSelectedChip('FREE FOOD')}>
                  <Text style={styles.loadMoreText}>Lihat semua FREE FOOD</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {indonesianDeals.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.blockTitle}>Indonesian Picks</Text>
              {visibleIndonesianDeals.map(renderDealCard)}
              {indonesianDeals.length > visibleIndonesianDeals.length ? (
                <TouchableOpacity style={styles.loadMoreButton} onPress={() => setVisibleIndoCount((prev) => prev + 8)}>
                  <Text style={styles.loadMoreText}>Lihat lebih banyak Indonesian</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {westernDeals.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.blockTitle}>Western Picks</Text>
              {visibleWesternDeals.map(renderDealCard)}
              {westernDeals.length > visibleWesternDeals.length ? (
                <TouchableOpacity style={styles.loadMoreButton} onPress={() => setVisibleWestCount((prev) => prev + 8)}>
                  <Text style={styles.loadMoreText}>Lihat lebih banyak Western</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {matchedDeals.length === 0 && !loading ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>Tidak ada hasil</Text>
              <Text style={styles.emptySub}>Coba ubah filter, kata kunci, atau tarik untuk refresh.</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.bottomNav}>
          <TouchableOpacity style={[styles.navItem, styles.navItemActive]}>
            <Text style={[styles.navText, styles.navTextActive]}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('History')}>
            <Text style={styles.navText}>Orders</Text>
          </TouchableOpacity>
          {user?.type === 'admin' ? (
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Admin')}>
              <Text style={styles.navText}>Admin</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Logout')}>
              <Text style={styles.navText}>Profile</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterRow: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D0D0D0',
    backgroundColor: '#F7F7F7',
  },
  filterChipActive: {
    backgroundColor: '#080808',
    borderColor: '#080808',
  },
  filterChipText: {
    fontWeight: '700',
    color: '#555',
    fontSize: 16,
  },
  filterChipTextActive: {
    color: '#FFF',
  },
  sectionTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: '#111',
    marginTop: spacing.sm,
  },
  sectionSub: {
    fontSize: 16,
    color: '#737373',
    marginBottom: spacing.md,
    marginTop: 2,
  },
  adminEntryButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  adminEntryText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 13,
  },
  quickActions: {
    marginBottom: spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  secondaryQuickButton: {
    backgroundColor: '#E8F9F1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  secondaryQuickButtonText: {
    color: '#0A8B65',
    fontWeight: '800',
    fontSize: 12,
  },
  searchInput: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E2E2',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#111',
    marginBottom: spacing.sm,
  },
  sectionBlock: {
    marginBottom: spacing.md,
  },
  blockTitle: {
    color: '#111',
    fontWeight: '900',
    fontSize: 24,
    marginBottom: spacing.sm,
  },
  card: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#FFF',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#E6E6E6',
  },
  imageWrap: {
    height: 220,
    backgroundColor: '#F0F0F0',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  discountBadge: {
    position: 'absolute',
    right: 16,
    top: 16,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0CB987',
  },
  discountBadgeText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 18,
  },
  timeBadge: {
    position: 'absolute',
    left: 14,
    bottom: 14,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  timeBadgeText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  infoWrap: {
    padding: spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoDot: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoDotText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '900',
  },
  cuisineBadge: {
    backgroundColor: '#E8F9F1',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  cuisineBadgeText: {
    color: '#0A8B65',
    fontWeight: '900',
    fontSize: 11,
  },
  cuisineText: {
    color: '#6B7280',
    marginTop: 2,
    fontSize: 13,
    fontWeight: '600',
  },
  foodName: {
    color: '#111',
    fontSize: 26,
    fontWeight: '900',
    flex: 1,
    paddingRight: spacing.sm,
  },
  ratingPill: {
    backgroundColor: '#FFF8E6',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  ratingText: {
    color: '#B36A00',
    fontWeight: '800',
    fontSize: 14,
  },
  meta: {
    color: '#666',
    fontSize: 16,
    marginBottom: 3,
    fontWeight: '600',
  },
  priceRow: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#EFEFEF',
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  originalPrice: {
    color: '#AAA',
    fontSize: 15,
    textDecorationLine: 'line-through',
  },
  finalPrice: {
    color: '#111',
    fontWeight: '900',
    fontSize: 27,
  },
  orderButton: {
    backgroundColor: '#070707',
    borderRadius: 18,
    paddingHorizontal: 24,
    paddingVertical: 13,
  },
  orderButtonText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 17,
  },
  adminActionRow: {
    gap: spacing.sm,
    alignItems: 'stretch',
  },
  homeDeleteButton: {
    backgroundColor: colors.danger,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
  },
  homeDeleteButtonText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 14,
  },
  emptyWrap: {
    marginTop: spacing.xl,
    alignItems: 'center',
  },
  emptyTitle: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 20,
  },
  emptySub: {
    color: colors.muted,
    marginTop: spacing.sm,
  },
  loadingText: {
    color: '#6B7280',
    marginBottom: spacing.md,
    fontWeight: '600',
  },
  loadMoreButton: {
    backgroundColor: '#E8F9F1',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  loadMoreText: {
    color: '#0A8B65',
    fontWeight: '800',
  },
  bottomNav: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFF',
    borderTopColor: '#E5E5E5',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
  },
  navItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  navItemActive: {
    backgroundColor: '#E8F9F1',
    borderRadius: 12,
  },
  navText: {
    fontSize: 14,
    color: '#8A8A8A',
    fontWeight: '600',
  },
  navTextActive: {
    color: '#0CB987',
    fontWeight: '800',
  },
});
