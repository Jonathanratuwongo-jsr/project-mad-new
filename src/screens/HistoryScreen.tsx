import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { runConvexQuery } from '@/lib/convexClient';
import { colors, radius, spacing } from '@/theme';

function statusColor(status: string) {
  if (status === 'approved') return '#0CB987';
  if (status === 'completed') return '#3267D8';
  return '#E67E22';
}

type Props = {
  navigation: any;
};

export function HistoryScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [history, setHistory] = useState<Array<{
    _id: string;
    foodName: string;
    status?: 'pending' | 'approved' | 'completed';
    claimCode?: string;
    priceLabel: string;
    createdAt: number;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user?._id) {
      setHistory([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await runConvexQuery('orders:listByUser', { userId: user._id });
      setHistory((data as Array<any>) ?? []);
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useFocusEffect(
    useCallback(() => {
      loadHistory().catch(() => undefined);
    }, [loadHistory]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadHistory();
    } finally {
      setRefreshing(false);
    }
  }, [loadHistory]);

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text style={styles.title}>History</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.schedulerButton} onPress={() => navigation.navigate('ClaimScheduler')}>
            <Text style={styles.schedulerButtonText}>📅 Scheduler</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Home')}>
            <Text style={styles.link}>Home</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingBottom: spacing.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.foodName}>{item.foodName}</Text>
            <Text style={styles.price}>{new Date(item.createdAt).toLocaleString()}</Text>
            <View style={styles.metaRow}>
              <Text style={[styles.status, { color: statusColor(item.status ?? 'pending') }]}>{(item.status ?? 'pending').toUpperCase()}</Text>
              <Text style={styles.code}>{item.claimCode ?? '-'}</Text>
            </View>
            <Text style={styles.price}>{item.priceLabel}</Text>
            {(item.status === 'pending' || item.status === 'approved') ? (
              <TouchableOpacity style={styles.schedulerButton} onPress={() => navigation.navigate('QRCode', { orderId: item._id })}>
                <Text style={styles.schedulerButtonText}>
                  {item.status === 'approved' ? 'Claim Sekarang' : 'Tunjukkan QR'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>{loading ? 'Memuat...' : 'Belum ada order.'}</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  schedulerButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  schedulerButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 12,
  },
  title: {
    color: '#111',
    fontWeight: '900',
    fontSize: 32,
  },
  link: {
    color: colors.primary,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  foodName: {
    color: '#111',
    fontSize: 20,
    fontWeight: '900',
  },
  price: {
    color: '#555',
    marginTop: 4,
    fontWeight: '700',
  },
  metaRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  status: {
    fontWeight: '900',
  },
  code: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
  },
  deleteButton: {
    marginTop: spacing.sm,
    alignSelf: 'flex-end',
    backgroundColor: colors.danger,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  deleteButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 12,
  },
  empty: {
    color: '#777',
    textAlign: 'center',
    marginTop: spacing.xl,
  },
});
