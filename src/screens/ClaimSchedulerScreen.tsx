import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { runConvexMutation, runConvexQuery } from '@/lib/convexClient';
import { colors, radius, spacing } from '@/theme';

const CLAIM_TIME_ZONE = 'Asia/Makassar';

type Props = {
  navigation: any;
};

type UserPref = {
  _id: string;
  userId: string;
  preferredCuisine: 'indonesian' | 'western' | 'all';
  preferredDiscount: number;
  notificationEnabled: boolean;
};

type ScheduledClaim = {
  _id: string;
  userId: string;
  foodId: string;
  scheduledTime: number;
  status: 'pending' | 'notified' | 'claimed' | 'missed' | 'cancelled';
  reason: string;
  food?: { name: string; discount: number; isFreeFood: boolean };
};

export function ClaimSchedulerScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<UserPref | null>(null);
  const [scheduled, setScheduled] = useState<ScheduledClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    try {
      const [prefsData, scheduledData] = await Promise.all([
        runConvexQuery('scheduler:getUserPreferences', { userId: user._id }),
        runConvexQuery('scheduler:getScheduledClaims', { userId: user._id }),
      ] as const);

      setPrefs(prefsData as UserPref);
      setScheduled(scheduledData as ScheduledClaim[]);
    } catch (error) {
      Alert.alert('Error', 'Gagal memuat data scheduler');
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleUpdatePref = async (updates: Partial<UserPref>) => {
    if (!user || !prefs) return;

    setSaving(true);
    try {
      const updated = await runConvexMutation('scheduler:updateUserPreferences', {
        userId: user._id,
        ...updates,
      });
      setPrefs(updated as UserPref);
      Alert.alert('Success', 'Preferensi berhasil diupdate!');
    } catch (error) {
      Alert.alert('Error', 'Gagal update preferensi');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateSchedule = async () => {
    if (!user) return;

    setSaving(true);
    try {
      const result = await runConvexMutation('scheduler:generateSmartSchedule', { userId: user._id });
      Alert.alert('Success', result?.message || 'Jadwal berhasil dibuat!');
      await loadData();
    } catch (error) {
      Alert.alert('Error', 'Gagal generate jadwal');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelSchedule = async (scheduleId: string) => {
    if (!user) return;

    Alert.alert('Batalkan Jadwal', 'Yakin ingin membatalkan jadwal claim ini?', [
      { text: 'Tidak', style: 'cancel' },
      {
        text: 'Ya, Batalkan',
        style: 'destructive',
        onPress: async () => {
          setCancellingId(scheduleId);
          try {
            const result = await runConvexMutation('scheduler:cancelScheduledClaim', {
              userId: user._id,
              scheduleId,
            });
            const response = result as { success?: boolean; message?: string };
            if (response?.success) {
              Alert.alert('Berhasil', response.message || 'Jadwal berhasil dibatalkan');
              await loadData();
            } else {
              Alert.alert('Gagal', response?.message || 'Gagal membatalkan jadwal');
            }
          } catch (error) {
            Alert.alert('Error', 'Terjadi kesalahan saat membatalkan jadwal');
          } finally {
            setCancellingId(null);
          }
        },
      },
    ]);
  };

  const upcomingClaims = useMemo(() => {
    return scheduled
      .filter((s) => s.status === 'pending' || s.status === 'notified')
      .sort((a, b) => a.scheduledTime - b.scheduledTime);
  }, [scheduled]);

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString('id-ID', {
      timeZone: CLAIM_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    });
  };

  if (loading) {
    return (
      <Screen>
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Memuat scheduler...</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.backButton}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Smart Claim Scheduler</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚙️ Preferensi Anda</Text>

          <View style={styles.prefCard}>
            <Text style={styles.prefLabel}>Jenis Makanan</Text>
            <View style={styles.buttonGroup}>
              {(['all', 'indonesian', 'western'] as const).map((cuisine) => (
                <TouchableOpacity
                  key={cuisine}
                  style={[
                    styles.prefButton,
                    prefs?.preferredCuisine === cuisine && styles.prefButtonActive,
                  ]}
                  onPress={() => handleUpdatePref({ preferredCuisine: cuisine })}
                >
                  <Text
                    style={[
                      styles.prefButtonText,
                      prefs?.preferredCuisine === cuisine && styles.prefButtonTextActive,
                    ]}
                  >
                    {cuisine === 'all' ? 'Semua' : cuisine === 'indonesian' ? 'Indonesia' : 'Western'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.prefCard}>
            <View style={styles.notifRow}>
              <View>
                <Text style={styles.prefLabel}>Notifikasi</Text>
                <Text style={styles.prefSub}>Ingatkan 30 menit sebelum jadwal claim</Text>
              </View>
              <Switch
                value={prefs?.notificationEnabled || false}
                onValueChange={(val) => handleUpdatePref({ notificationEnabled: val })}
                trackColor={{ false: '#ccc', true: colors.primary }}
              />
            </View>
          </View>

          <TouchableOpacity
            style={[styles.generateButton, saving && styles.generateButtonDisabled]}
            onPress={handleGenerateSchedule}
            disabled={saving}
          >
            <Text style={styles.generateButtonText}>
              {saving ? '⏳ Membuat jadwal...' : '✨ Generate Jadwal Claim Pintar'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            📅 Jadwal Mendatang ({upcomingClaims.length})
          </Text>

          {upcomingClaims.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Belum ada jadwal claim</Text>
              <Text style={styles.emptySub}>Tekan tombol di atas untuk generate jadwal</Text>
            </View>
          ) : (
            <View style={styles.claimsList}>
              {upcomingClaims.map((claim) => (
                <View key={claim._id} style={styles.claimCard}>
                  <View style={styles.claimHeader}>
                    <Text style={styles.claimName}>{claim.food?.name || 'Makanan'}</Text>
                    <View
                      style={[
                        styles.claimBadge,
                        claim.status === 'notified' && styles.claimBadgeNotified,
                      ]}
                    >
                      <Text style={styles.claimBadgeText}>
                        {claim.status === 'pending' ? '⏳ Pending' : '🔔 Notified'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.claimTime}>
                    <Text style={styles.claimTimeText}>⏰ {formatTime(claim.scheduledTime)}</Text>
                  </View>
                  <View style={styles.claimDiscount}>
                    <Text style={styles.claimDiscountText}>
                      {claim.food?.isFreeFood ? '🎁 FREE FOOD' : `Diskon ${claim.food?.discount}%`}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.cancelButton, cancellingId === claim._id && styles.cancelButtonDisabled]}
                    onPress={() => handleCancelSchedule(claim._id)}
                    disabled={cancellingId === claim._id}
                  >
                    <Text style={styles.cancelButtonText}>
                      {cancellingId === claim._id ? 'Membatalkan...' : 'Batalkan Jadwal'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {scheduled.filter((s) => s.status === 'claimed' || s.status === 'missed').length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              ✅ Claim Selesai (
              {scheduled.filter((s) => s.status === 'claimed' || s.status === 'missed').length})
            </Text>
            <View style={styles.historyList}>
              {scheduled
                .filter((s) => s.status === 'claimed' || s.status === 'missed')
                .slice(0, 5)
                .map((claim) => (
                  <View key={claim._id} style={styles.historyCard}>
                    <Text style={styles.historyText}>
                      {claim.status === 'claimed' ? '✅' : '❌'} {claim.food?.name}
                    </Text>
                    <Text style={styles.historyTime}>{formatTime(claim.scheduledTime)}</Text>
                  </View>
                ))}
            </View>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: colors.muted,
    fontWeight: '600',
  },
  content: {
    paddingBottom: spacing.xl,
  },
  header: {
    marginBottom: spacing.lg,
  },
  backButton: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.text,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  prefCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E2E2',
  },
  prefLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  prefSub: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  prefButton: {
    flex: 1,
    minWidth: 80,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: '#F3F3F3',
    borderRadius: radius.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E2E2',
  },
  prefButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  prefButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  prefButtonTextActive: {
    color: colors.white,
  },
  notifRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  generateButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  generateButtonDisabled: {
    opacity: 0.7,
  },
  generateButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
  },
  claimsList: {
    gap: spacing.md,
  },
  claimCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E2E2',
  },
  claimHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  claimName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
  },
  claimBadge: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  claimBadgeNotified: {
    backgroundColor: '#E3F2FD',
  },
  claimBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E67E22',
  },
  claimTime: {
    marginBottom: spacing.xs,
  },
  claimTimeText: {
    fontSize: 13,
    color: colors.muted,
    fontWeight: '500',
  },
  claimDiscount: {
    marginTop: spacing.sm,
  },
  claimDiscountText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  cancelButton: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    backgroundColor: '#FDECEC',
    borderColor: '#F8B4B4',
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  cancelButtonDisabled: {
    opacity: 0.7,
  },
  cancelButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C0392B',
  },
  emptyCard: {
    backgroundColor: '#F5F5F5',
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  emptySub: {
    fontSize: 13,
    color: colors.muted,
  },
  historyList: {
    gap: spacing.sm,
  },
  historyCard: {
    backgroundColor: '#F5F5F5',
    borderRadius: radius.sm,
    padding: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
  },
  historyTime: {
    fontSize: 12,
    color: colors.muted,
  },
});
