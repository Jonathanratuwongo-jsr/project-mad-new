import React, { useMemo, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { useOrders } from '@/contexts/OrderContext';
import { formatRupiah } from '@/lib/deals';
import { runConvexMutation } from '@/lib/convexClient';
import { colors, radius, spacing } from '@/theme';
import type { RestaurantDeal } from '@/types';

type Props = {
  navigation: any;
  route: {
    params: {
      deal: RestaurantDeal;
    };
  };
};

export function DetailScreen({ navigation, route }: Props) {
  const { user } = useAuth();
  const { createOrder, findOrderByFoodId } = useOrders();
  const [submitting, setSubmitting] = useState(false);

  const deal = route.params.deal;
  const activeOrder = findOrderByFoodId(deal._id);
  const organizationFinalPrice = deal.isFreeFood ? 0 : Math.round(deal.finalPrice * 0.85);
  const displayFinalPrice =
    !deal.isFreeFood && user?.type === 'organization' ? organizationFinalPrice : deal.finalPrice;

  const statusColor = useMemo(() => {
    if (!activeOrder) return '#7A7A7A';
    if (activeOrder.status === 'approved') return '#0CB987';
    if (activeOrder.status === 'completed') return '#3267D8';
    return '#E67E22';
  }, [activeOrder]);

  const onCreateOrder = async () => {
    if (!user) return;

    if (deal.isFreeFood && user.type !== 'organization') {
      Alert.alert('Akses dibatasi', 'FREE FOOD hanya bisa dipesan oleh akun organisasi.');
      return;
    }

    setSubmitting(true);
    try {
      let claimCode: string | undefined;
      if (deal.isFreeFood) {
        const claimResult = await runConvexMutation('claims:claimFood', {
          userId: user._id,
          foodId: deal._id,
        }) as { qrCode?: string };
        claimCode = claimResult.qrCode;
      }

      const finalPrice = deal.isFreeFood
        ? 0
        : user.type === 'organization'
          ? Math.round(deal.finalPrice * 0.85)
          : deal.finalPrice;

      const order = await createOrder({
        foodId: deal._id,
        foodName: deal.name,
        priceLabel: deal.isFreeFood ? 'GRATIS' : formatRupiah(finalPrice),
        initialStatus: 'pending',
        claimCode,
      });

      Alert.alert('Pesanan dibuat', 'Lanjutkan untuk melihat detail pesanan dan QR claim.');
      navigation.navigate('Detail', { deal, orderId: order.id });
    } catch (error) {
      Alert.alert('Gagal memesan', error instanceof Error ? error.message : 'Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <Image source={{ uri: deal.imageUrl }} style={styles.image} resizeMode="cover" />

        <Text style={styles.title}>{deal.name}</Text>
        <Text style={styles.meta}>{deal.restaurantName} - {deal.area}</Text>

        <View style={styles.priceCard}>
          <Text style={styles.priceLabel}>Harga</Text>
          <Text style={styles.priceValue}>{deal.isFreeFood ? 'GRATIS' : formatRupiah(displayFinalPrice)}</Text>
          {!deal.isFreeFood ? <Text style={styles.strike}>{formatRupiah(deal.originalPrice)}</Text> : null}
          {!deal.isFreeFood && user?.type === 'organization' ? (
            <Text style={styles.orgBenefit}>Benefit organisasi aktif: tambahan diskon 15%</Text>
          ) : null}
        </View>

        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>Status Pesanan</Text>
          <Text style={[styles.statusValue, { color: statusColor }]}>
            {activeOrder ? activeOrder.status.toUpperCase() : 'BELUM ADA PESANAN'}
          </Text>
          <Text style={styles.statusSub}>Tunjukkan QR ke provider. Setelah provider scan, Anda bisa claim.</Text>

          {(activeOrder?.status === 'pending' || activeOrder?.status === 'approved') ? (
            <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate('QRCode', { orderId: activeOrder.id })}>
              <Text style={styles.primaryButtonText}>
                {activeOrder?.status === 'approved' ? 'Claim Sekarang' : 'Tunjukkan QR ke Provider'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!activeOrder ? (
          <TouchableOpacity style={styles.primaryButton} onPress={onCreateOrder} disabled={submitting}>
            <Text style={styles.primaryButtonText}>{submitting ? 'Memproses...' : 'Pesan Sekarang'}</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity style={styles.ghostButton} onPress={() => navigation.navigate('History')}>
          <Text style={styles.ghostText}>Lihat Riwayat</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: 250,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  title: {
    color: '#111',
    fontSize: 30,
    fontWeight: '900',
  },
  meta: {
    marginTop: 6,
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  priceCard: {
    marginTop: spacing.md,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  priceLabel: {
    color: '#777',
    fontWeight: '600',
  },
  priceValue: {
    marginTop: 6,
    color: '#111',
    fontSize: 32,
    fontWeight: '900',
  },
  strike: {
    color: '#AAA',
    marginTop: 2,
    textDecorationLine: 'line-through',
  },
  orgBenefit: {
    marginTop: spacing.xs,
    color: '#0B8C65',
    fontWeight: '700',
  },
  statusCard: {
    marginTop: spacing.md,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  statusTitle: {
    color: '#111',
    fontWeight: '800',
    fontSize: 18,
  },
  statusValue: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: '900',
  },
  statusSub: {
    marginTop: 6,
    color: '#7A7A7A',
    lineHeight: 19,
  },
  primaryButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 16,
  },
  secondaryButton: {
    marginTop: spacing.sm,
    backgroundColor: '#E8F9F1',
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#0B8C65',
    fontWeight: '700',
  },
  ghostButton: {
    marginTop: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#CCC',
    paddingVertical: 12,
    alignItems: 'center',
  },
  ghostText: {
    color: '#444',
    fontWeight: '700',
  },
});
