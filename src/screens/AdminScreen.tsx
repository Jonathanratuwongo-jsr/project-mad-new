import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '@/contexts/AuthContext';
import { runConvexAction, runConvexMutation, runConvexQuery } from '@/lib/convexClient';
import { FoodCard } from '@/components/FoodCard';
import { Screen } from '@/components/Screen';
import { colors, radius, spacing } from '@/theme';
import type { Food } from '@/types';

type Props = {
  navigation: any;
};

export function AdminScreen({ navigation }: Props) {
  const { user, signOut } = useAuth();
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [cuisine, setCuisine] = useState<'indonesian' | 'western'>('indonesian');
  const [originalPrice, setOriginalPrice] = useState('');
  const [discount, setDiscount] = useState('');
  const [isFreeFood, setIsFreeFood] = useState(false);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [allergens, setAllergens] = useState('');
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const resetForm = () => {
    setEditingFoodId(null);
    setName('');
    setRestaurantName('');
    setImageUrl('');
    setLat('');
    setLng('');
    setCuisine('indonesian');
    setOriginalPrice('');
    setDiscount('');
    setIsFreeFood(false);
    setDescription('');
    setCategory('');
    setAllergens('');
  };

  const fetchFoods = useCallback(async () => {
    const result = await runConvexQuery('foods:getFoods', { userType: 'admin' });
    setFoods(result as Food[]);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await fetchFoods();
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }, [fetchFoods]);

  useEffect(() => {
    load();
  }, [load]);

  const parseCoordinate = (value: string) => Number(value.trim().replace(',', '.'));
  const parseDiscount = (value: string) => Number(value.trim().replace(',', '.'));
  const parsePrice = (value: string) => {
    const digitsOnly = value.replace(/[^\d]/g, '');
    return Number(digitsOnly);
  };

  const onPickImage = async (useCamera: boolean) => {
    const permission = useCamera 
      ? await ImagePicker.requestCameraPermissionsAsync() 
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (!permission.granted) {
      Alert.alert('Permission', 'Izin kamera/galeri diperlukan untuk fitur ini.');
      return;
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.7 });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      // Note: In a real app, you would upload to Convex storage first.
      // For instant analysis, we send the base64.
      if (asset.base64) {
        onAnalyzeBase64(asset.base64, asset.mimeType || 'image/jpeg');
      }
      if (asset.uri) setImageUrl(asset.uri); // Temporary URI for preview
    }
  };

  const onAnalyzeBase64 = async (base64: string, mimeType: string) => {
    setAnalyzing(true);
    try {
      const result: any = await runConvexAction('ai:analyzeFoodImage', { 
        base64Data: base64,
        mimeType: mimeType
      });
      if (result) {
        if (result.name) setName(result.name);
        if (result.description) setDescription(result.description);
        if (result.category) setCategory(result.category);
        if (result.allergens) setAllergens(result.allergens);
        Alert.alert('AI Success', 'Berhasil menganalisis foto lokal Anda!');
      }
    } catch (error) {
      Alert.alert('AI Error', error instanceof Error ? error.message : 'Gagal memproses gambar.');
    } finally {
      setAnalyzing(false);
    }
  };

  const onAnalyzeUrl = async () => {
    if (!imageUrl.trim()) {
      Alert.alert('Validation', 'Harap isi URL Gambar terlebih dahulu.');
      return;
    }
    setAnalyzing(true);
    try {
      const result: any = await runConvexAction('ai:analyzeFoodImage', { imageUrl: imageUrl.trim() });
      if (result) {
        if (result.name) setName(result.name);
        if (result.description) setDescription(result.description);
        if (result.category) setCategory(result.category);
        if (result.allergens) setAllergens(result.allergens);
        Alert.alert('AI Success', 'Berhasil menganalisis gambar URL!');
      }
    } catch (error) {
      Alert.alert('AI Error', error instanceof Error ? error.message : 'Gagal memproses gambar.');
    } finally {
      setAnalyzing(false);
    }
  };

  const onSaveFood = async () => {
    if (!name || !lat || !lng || !discount) {
      Alert.alert('Validation', 'Semua field wajib diisi.');
      return;
    }

    if (!isFreeFood && !originalPrice.trim()) {
      Alert.alert('Validation', 'Harga asli wajib diisi untuk menu diskon.');
      return;
    }

    if (!user || user.type !== 'admin') {
      Alert.alert('Access denied', 'Hanya admin yang bisa menambah makanan.');
      return;
    }

    const latNumber = parseCoordinate(lat);
    const lngNumber = parseCoordinate(lng);
    const discountNumber = parseDiscount(discount);
    const originalPriceNumber = originalPrice.trim() ? parsePrice(originalPrice) : 0;

    if (!Number.isFinite(latNumber) || !Number.isFinite(lngNumber) || !Number.isFinite(originalPriceNumber) || !Number.isFinite(discountNumber)) {
      Alert.alert('Validation', 'Latitude, longitude, harga, dan discount harus angka yang valid.');
      return;
    }

    if (latNumber < -90 || latNumber > 90 || lngNumber < -180 || lngNumber > 180) {
      Alert.alert('Validation', 'Koordinat tidak valid.');
      return;
    }

    if (originalPriceNumber < 0) {
      Alert.alert('Validation', 'Harga tidak boleh negatif.');
      return;
    }

    if (discountNumber < 0 || discountNumber > 100) {
      Alert.alert('Validation', 'Discount harus di antara 0 sampai 100.');
      return;
    }

    setSaving(true);
    try {
      if (editingFoodId) {
        await runConvexMutation('foods:updateFood', {
          foodId: editingFoodId,
          adminId: user._id,
          name: name.trim(),
          restaurantName: restaurantName.trim(),
          imageUrl: imageUrl.trim(),
          lat: latNumber,
          lng: lngNumber,
          cuisine,
          description,
          category,
          allergens,
          originalPrice: originalPriceNumber,
          discount: discountNumber,
          isFreeFood,
        });
      } else {
        await runConvexMutation('foods:addFood', {
          name: name.trim(),
          restaurantName: restaurantName.trim(),
          imageUrl: imageUrl.trim(),
          lat: latNumber,
          lng: lngNumber,
          cuisine,
          description,
          category,
          allergens,
          originalPrice: originalPriceNumber,
          discount: discountNumber,
          isFreeFood,
          adminId: user._id,
        });
      }

      resetForm();
      await fetchFoods();
      Alert.alert('Success', editingFoodId ? 'Food updated.' : 'Food added.');
    } catch (error) {
      Alert.alert(editingFoodId ? 'Update failed' : 'Add failed', error instanceof Error ? error.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const onEditFood = (food: Food) => {
    setEditingFoodId(food._id);
    setName(food.name);
    setRestaurantName(food.restaurantName ?? '');
    setImageUrl(food.imageUrl ?? '');
    setLat(String(food.lat));
    setLng(String(food.lng));
    setCuisine(food.cuisine ?? 'indonesian');
    setOriginalPrice(food.originalPrice !== undefined ? String(food.originalPrice) : '');
    setDiscount(String(food.discount));
    setIsFreeFood(food.isFreeFood);
    setDescription(food.description ?? '');
    setCategory(food.category ?? '');
    setAllergens(food.allergens ?? '');
  };

  const onDeleteFood = async (food: Food) => {
    Alert.alert('Delete food', `Delete ${food.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await runConvexMutation('foods:deleteFood', { foodId: food._id, adminId: user?._id });
            await fetchFoods();
          } catch (error) {
            Alert.alert('Delete failed', error instanceof Error ? error.message : 'Coba lagi.');
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Admin Panel</Text>
        <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.subtitle}>{user?.email}</Text>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>{editingFoodId ? 'Edit food' : 'Add food'}</Text>

          <TextInput placeholder="Name" placeholderTextColor={colors.muted} value={name} onChangeText={setName} style={styles.input} />
          <TextInput placeholder="Restaurant name" placeholderTextColor={colors.muted} value={restaurantName} onChangeText={setRestaurantName} style={styles.input} />
          
          <View style={styles.aiSection}>
            <Text style={styles.label}>Foto Makanan (AI Auto-Tag)</Text>
            <View style={styles.mediaButtons}>
              <TouchableOpacity style={styles.mediaButton} onPress={() => onPickImage(true)} disabled={analyzing}>
                <Text style={styles.mediaButtonText}>📸 Ambil Foto</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.mediaButton} onPress={() => onPickImage(false)} disabled={analyzing}>
                <Text style={styles.mediaButtonText}>🖼️ Galeri</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.aiRow}>
              <TextInput 
                placeholder="Atau masukkan URL Gambar" 
                placeholderTextColor={colors.muted} 
                value={imageUrl} 
                onChangeText={setImageUrl} 
                autoCapitalize="none" 
                style={[styles.input, { flex: 1, marginBottom: 0 }]} 
              />
              <TouchableOpacity style={styles.aiButton} onPress={onAnalyzeUrl} disabled={analyzing}>
                <Text style={styles.aiButtonText}>{analyzing ? '...' : '✨ AI'}</Text>
              </TouchableOpacity>
            </View>
            {analyzing && <Text style={styles.analyzingText}>🤖 Sedang menganalisis makanan Anda...</Text>}
          </View>

          <TextInput placeholder="Deskripsi" placeholderTextColor={colors.muted} value={description} onChangeText={setDescription} style={[styles.input, { marginTop: spacing.sm }]} />
          <TextInput placeholder="Kategori (cth: Roti, Makanan Berat)" placeholderTextColor={colors.muted} value={category} onChangeText={setCategory} style={styles.input} />
          <TextInput placeholder="Peringatan Alergen (cth: Mengandung susu)" placeholderTextColor={colors.muted} value={allergens} onChangeText={setAllergens} style={styles.input} />

          <TextInput placeholder="Latitude" placeholderTextColor={colors.muted} value={lat} onChangeText={setLat} keyboardType="decimal-pad" style={styles.input} />
          <TextInput placeholder="Longitude" placeholderTextColor={colors.muted} value={lng} onChangeText={setLng} keyboardType="decimal-pad" style={styles.input} />

          <View style={styles.cuisineWrap}>
            <Text style={styles.cuisineLabel}>Kategori Makanan</Text>
            <View style={styles.cuisineRow}>
              <TouchableOpacity
                style={[styles.cuisineButton, cuisine === 'indonesian' && styles.cuisineButtonActive]}
                onPress={() => setCuisine('indonesian')}
              >
                <Text style={[styles.cuisineButtonText, cuisine === 'indonesian' && styles.cuisineButtonTextActive]}>Indonesia</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.cuisineButton, cuisine === 'western' && styles.cuisineButtonActive]}
                onPress={() => setCuisine('western')}
              >
                <Text style={[styles.cuisineButtonText, cuisine === 'western' && styles.cuisineButtonTextActive]}>Western</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TextInput placeholder="Harga asli" placeholderTextColor={colors.muted} value={originalPrice} onChangeText={setOriginalPrice} keyboardType="number-pad" style={styles.input} />
          <TextInput placeholder="Discount" placeholderTextColor={colors.muted} value={discount} onChangeText={setDiscount} keyboardType="number-pad" style={styles.input} />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>FREE FOOD</Text>
            <Switch value={isFreeFood} onValueChange={setIsFreeFood} />
          </View>

          <TouchableOpacity style={styles.button} onPress={onSaveFood} disabled={saving}>
            <Text style={styles.buttonText}>{saving ? 'Saving...' : editingFoodId ? 'Update food' : 'Save food'}</Text>
          </TouchableOpacity>

          {editingFoodId ? (
            <TouchableOpacity style={styles.cancelButton} onPress={resetForm} disabled={saving}>
              <Text style={styles.cancelButtonText}>Cancel edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Food list</Text>
          <TouchableOpacity onPress={load}>
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          scrollEnabled={false}
          data={foods}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <View>
              <FoodCard food={item} showDelete onDelete={onDeleteFood} />
              <TouchableOpacity style={styles.editButton} onPress={() => onEditFood(item)}>
                <Text style={styles.editButtonText}>Edit resto & gambar</Text>
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>{loading ? 'Loading...' : 'No food data yet.'}</Text>}
        />
      </ScrollView>

      <TouchableOpacity style={styles.mapButton} onPress={() => navigation.navigate('Map')}>
        <Text style={styles.mapButtonText}>Open map</Text>
      </TouchableOpacity>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  backButton: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backButtonText: {
    color: colors.text,
    fontWeight: '700',
  },
  title: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    marginBottom: spacing.md,
  },
  logoutButton: {
    backgroundColor: colors.danger,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  logoutText: {
    color: colors.white,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 18,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: spacing.sm,
    color: colors.text,
  },
  cuisineWrap: {
    marginBottom: spacing.sm,
  },
  cuisineLabel: {
    color: colors.text,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  cuisineRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cuisineButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cuisineButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  cuisineButtonText: {
    color: colors.text,
    fontWeight: '700',
  },
  cuisineButtonTextActive: {
    color: colors.white,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  switchLabel: {
    color: colors.text,
    fontWeight: '700',
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 13,
    alignItems: 'center',
  },
  buttonText: {
    color: colors.white,
    fontWeight: '700',
  },
  cancelButton: {
    marginTop: spacing.sm,
    borderRadius: radius.sm,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: colors.text,
    fontWeight: '700',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  refreshText: {
    color: colors.accent,
    fontWeight: '700',
  },
  empty: {
    color: colors.muted,
    textAlign: 'center',
    marginVertical: spacing.lg,
  },
  editButton: {
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  editButtonText: {
    color: colors.accent,
    fontWeight: '700',
  },
  mapButton: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  mapButtonText: {
    color: colors.white,
    fontWeight: '800',
  },
  aiSection: {
    marginBottom: spacing.sm,
    backgroundColor: '#f8f9fa',
    padding: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    color: colors.text,
    fontWeight: '700',
    marginBottom: 8,
    fontSize: 14,
  },
  mediaButtons: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  mediaButton: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  mediaButtonText: {
    color: colors.primary,
    fontWeight: '700',
  },
  aiRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  aiButton: {
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 50,
  },
  aiButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  analyzingText: {
    marginTop: 8,
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
    fontStyle: 'italic',
  },
});
