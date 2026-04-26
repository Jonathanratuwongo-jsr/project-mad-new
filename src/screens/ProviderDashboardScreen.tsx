import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { runConvexMutation, runConvexQuery } from '@/lib/convexClient';
import { colors, radius, spacing } from '@/theme';
import type { Food } from '@/types';

type Props = { navigation: any };

export function ProviderDashboardScreen({ navigation }: Props) {
  const { user, signOut } = useAuth();
  const [providerName, setProviderName] = useState(user?.name ?? '');
  const [lat, setLat] = useState('-6.2000');
  const [lng, setLng] = useState('106.8166');

  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [discount, setDiscount] = useState('20');
  const [isFreeFood, setIsFreeFood] = useState(false);

  const [loadingFoods, setLoadingFoods] = useState(false);
  const [foods, setFoods] = useState<Food[]>([]);
  const [saving, setSaving] = useState(false);

  const parseCoordinate = (value: string) => Number(value.trim().replace(',', '.'));
  const parseDiscount = (value: string) => Number(value.trim().replace(',', '.'));
  const parsePrice = (value: string) => Number(value.replace(/[^\d]/g, ''));

  const canUse = user?.type === 'provider' || user?.type === 'admin';

  const loadMyFoods = useCallback(async () => {
    if (!user) return;
    setLoadingFoods(true);
    try {
      const all = (await runConvexQuery('foods:getFoods', { userType: 'provider' })) as Food[];
      const mine = all.filter((f) => f.createdBy === user._id);
      setFoods(mine.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)));
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Gagal memuat makanan.');
    } finally {
      setLoadingFoods(false);
    }
  }, [user]);

  const isValid = useMemo(() => {
    if (!canUse) return false;
    if (!providerName.trim()) return false;
    if (!name.trim()) return false;
    const latN = parseCoordinate(lat);
    const lngN = parseCoordinate(lng);
    const disc = parseDiscount(discount);
    if (!Number.isFinite(latN) || !Number.isFinite(lngN) || latN < -90 || latN > 90 || lngN < -180 || lngN > 180) return false;
    if (!Number.isFinite(disc) || disc < 0 || disc > 100) return false;
    if (!isFreeFood) {
      const priceN = parsePrice(originalPrice);
      if (!Number.isFinite(priceN) || priceN <= 0) return false;
    }
    return true;
  }, [canUse, providerName, name, lat, lng, discount, isFreeFood, originalPrice]);

  const onCreateFood = async () => {
    if (!user) return;
    if (!canUse) {
      Alert.alert('Access denied', 'Hanya provider yang bisa akses menu ini.');
      return;
    }
    if (!isValid) {
      Alert.alert('Validation', 'Lengkapi data provider & data makanan dengan benar.');
      return;
    }

    setSaving(true);
    try {
      const latN = parseCoordinate(lat);
      const lngN = parseCoordinate(lng);
      const disc = parseDiscount(discount);
      const priceN = originalPrice.trim() ? parsePrice(originalPrice) : undefined;

      const ensured = await runConvexMutation('providers:ensureForUser', {
        userId: user._id,
        name: providerName.trim(),
        lat: latN,
        lng: lngN,
      }) as { _id: string };

      await runConvexMutation('foods:addFoodAsProvider', {
        providerUserId: user._id,
        providerId: ensured._id,
        name: name.trim(),
        restaurantName: providerName.trim(),
        imageUrl: imageUrl.trim(),
        lat: latN,
        lng: lngN,
        discount: disc,
        originalPrice: priceN,
        isFreeFood,
      });

      setName('');
      setImageUrl('');
      setOriginalPrice('');
      setDiscount('20');
      setIsFreeFood(false);
      await loadMyFoods();
      Alert.alert('Success', 'Makanan berhasil ditambahkan.');
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <Screen>
        <Text style={{ color: colors.text }}>Please login.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Provider</Text>
        <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.subtitle}>{user.email}</Text>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate('ProviderScan')}>
            <Text style={styles.primaryButtonText}>Scan QR (Approve order)</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Profil Provider</Text>
          <TextInput
            placeholder="Nama resto / toko"
            placeholderTextColor={colors.muted}
            value={providerName}
            onChangeText={setProviderName}
            style={styles.input}
          />
          <View style={styles.row}>
            <TextInput placeholder="Lat" placeholderTextColor={colors.muted} value={lat} onChangeText={setLat} keyboardType="decimal-pad" style={[styles.input, { flex: 1 }]} />
            <TextInput placeholder="Lng" placeholderTextColor={colors.muted} value={lng} onChangeText={setLng} keyboardType="decimal-pad" style={[styles.input, { flex: 1 }]} />
          </View>
          <Text style={styles.helper}>
            Untuk sekarang lokasi provider pakai koordinat sederhana (nanti bisa kita ganti ke input alamat + GPS seperti user).
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Tambah menu</Text>
          <TextInput placeholder="Nama menu" placeholderTextColor={colors.muted} value={name} onChangeText={setName} style={styles.input} />
          <TextInput placeholder="Image URL (optional)" placeholderTextColor={colors.muted} value={imageUrl} onChangeText={setImageUrl} autoCapitalize="none" style={styles.input} />

          <View style={styles.row}>
            <TextInput placeholder="Harga asli" placeholderTextColor={colors.muted} value={originalPrice} onChangeText={setOriginalPrice} keyboardType="number-pad" style={[styles.input, { flex: 1 }]} />
            <TextInput placeholder="Discount %" placeholderTextColor={colors.muted} value={discount} onChangeText={setDiscount} keyboardType="number-pad" style={[styles.input, { flex: 1 }]} />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>FREE FOOD</Text>
            <Switch value={isFreeFood} onValueChange={setIsFreeFood} />
          </View>

          <TouchableOpacity style={[styles.primaryButton, !isValid && { opacity: 0.5 }]} onPress={onCreateFood} disabled={saving || !isValid}>
            <Text style={styles.primaryButtonText}>{saving ? 'Saving...' : 'Publish menu'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={styles.listHeader}>
            <Text style={styles.sectionTitle}>Menu saya</Text>
            <TouchableOpacity onPress={loadMyFoods} disabled={loadingFoods}>
              <Text style={styles.link}>{loadingFoods ? 'Loading...' : 'Refresh'}</Text>
            </TouchableOpacity>
          </View>
          {foods.length === 0 ? (
            <Text style={styles.empty}>Belum ada menu.</Text>
          ) : (
            foods.map((f) => (
              <View key={f._id} style={styles.foodRow}>
                <Text style={styles.foodName}>{f.name}</Text>
                <Text style={styles.foodMeta}>
                  {f.isFreeFood ? 'FREE' : `Disc ${f.discount}%`} · {f.restaurantName ?? providerName}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  backButton: { backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 10 },
  backButtonText: { color: colors.text, fontWeight: '700' },
  title: { color: colors.primary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.muted, marginBottom: spacing.md },
  logoutButton: { backgroundColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 10 },
  logoutText: { color: colors.white, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  sectionTitle: { color: colors.text, fontWeight: '800', fontSize: 18, marginBottom: spacing.sm },
  input: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 12, marginBottom: spacing.sm, color: colors.text },
  row: { flexDirection: 'row', gap: spacing.sm },
  helper: { color: colors.muted, marginTop: -2 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  switchLabel: { color: colors.text, fontWeight: '700' },
  primaryButton: { backgroundColor: colors.primary, borderRadius: radius.sm, paddingVertical: 13, alignItems: 'center' },
  primaryButtonText: { color: colors.white, fontWeight: '800' },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { color: colors.accent, fontWeight: '800' },
  empty: { color: colors.muted, marginTop: 6 },
  foodRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  foodName: { color: colors.text, fontWeight: '800' },
  foodMeta: { color: colors.muted, marginTop: 2 },
});

