import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Location from 'expo-location';

import { Screen } from '@/components/Screen';
import { colors, radius, spacing } from '@/theme';
import type { UserRole } from '@/types';

type Props = {
  navigation: any;
};

const roles: Array<{ label: string; value: UserRole }> = [
  { label: 'Individual', value: 'individual' },
  { label: 'Organization', value: 'organization' },
  { label: 'Provider', value: 'provider' },
  { label: 'Admin', value: 'admin' },
];

export function RegisterScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [income, setIncome] = useState('');
  const [dependents, setDependents] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState<UserRole>('individual');
  const [loading, setLoading] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);

  const onSubmit = async () => {
    const needsEligibility = type !== 'provider' && type !== 'admin';
    if (!name || !email || !password || !address) {
      Alert.alert('Validation', 'Nama, email, password, dan alamat wajib diisi.');
      return;
    }
    if (needsEligibility && (!income || !dependents || !employmentStatus)) {
      Alert.alert('Validation', 'Semua field wajib diisi untuk pengecekan eligibility.');
      return;
    }

    setLoading(true);
    try {
      navigation.navigate('Eligibility', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        type,
        income: needsEligibility ? Number(income) : 0,
        dependents: needsEligibility ? Number(dependents) : 0,
        employmentStatus: needsEligibility ? employmentStatus.trim() : 'provider',
        address: address.trim(),
      });
    } finally {
      setLoading(false);
    }
  };

  const resolveCurrentAddress = async () => {
    setResolvingAddress(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Izin lokasi dibutuhkan', 'Aktifkan izin lokasi untuk mengisi alamat otomatis.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({});
      const result = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
      const first = result[0];
      if (!first) {
        Alert.alert('Alamat tidak ditemukan', 'Masukkan alamat secara manual.');
        return;
      }
      const fullAddress = [
        first.name,
        first.street,
        first.district,
        first.city,
        first.region,
        first.postalCode,
      ]
        .filter(Boolean)
        .join(', ');
      setAddress(fullAddress);
    } catch {
      Alert.alert('Gagal mengambil alamat', 'Silakan isi alamat secara manual.');
    } finally {
      setResolvingAddress(false);
    }
  };

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Register</Text>
        <Text style={styles.subtitle}>Pilih role sesuai akun Anda.</Text>

        <TextInput
          placeholder="Nama lengkap"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={setName}
          style={styles.input}
        />
        <TextInput
          placeholder="Email"
          placeholderTextColor={colors.muted}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />
        <TextInput
          placeholder="Password"
          placeholderTextColor={colors.muted}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          style={styles.input}
        />
        {type !== 'provider' && type !== 'admin' ? (
          <>
            <TextInput
              placeholder="Income bulanan"
              placeholderTextColor={colors.muted}
              value={income}
              onChangeText={setIncome}
              keyboardType="number-pad"
              style={styles.input}
            />
            <TextInput
              placeholder="Jumlah tanggungan"
              placeholderTextColor={colors.muted}
              value={dependents}
              onChangeText={setDependents}
              keyboardType="number-pad"
              style={styles.input}
            />
            <TextInput
              placeholder="Status pekerjaan (unemployed/part-time/full-time)"
              placeholderTextColor={colors.muted}
              value={employmentStatus}
              onChangeText={setEmploymentStatus}
              style={styles.input}
            />
          </>
        ) : null}
        <TextInput
          placeholder="Alamat lengkap"
          placeholderTextColor={colors.muted}
          value={address}
          onChangeText={setAddress}
          style={styles.input}
        />
        <TouchableOpacity style={styles.addressButton} onPress={resolveCurrentAddress} disabled={resolvingAddress}>
          <Text style={styles.addressButtonText}>{resolvingAddress ? 'Mengambil alamat...' : 'Gunakan alamat saya saat ini'}</Text>
        </TouchableOpacity>

        <View style={styles.roleGroup}>
          {roles.map((role) => {
            const selected = role.value === type;
            return (
              <TouchableOpacity
                key={role.value}
                onPress={() => setType(role.value)}
                style={[styles.roleChip, selected && styles.roleChipActive]}
              >
                <Text style={[styles.roleText, selected && styles.roleTextActive]}>{role.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity style={styles.button} onPress={onSubmit} disabled={loading}>
          <Text style={styles.buttonText}>{loading ? 'Creating account...' : 'Create account'}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>Sudah punya akun? Login</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('Onboarding')}>
          <Text style={styles.subtleLink}>Kembali ke onboarding</Text>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  subtitle: {
    color: colors.muted,
    marginBottom: spacing.md,
  },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: spacing.md,
    color: colors.text,
  },
  roleGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  roleChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  roleText: {
    fontWeight: '700',
    color: colors.text,
  },
  roleTextActive: {
    color: colors.white,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  buttonText: {
    color: colors.white,
    fontWeight: '700',
  },
  link: {
    textAlign: 'center',
    color: colors.accent,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  subtleLink: {
    textAlign: 'center',
    color: colors.muted,
    fontWeight: '600',
  },
  addressButton: {
    marginTop: -spacing.xs,
    marginBottom: spacing.md,
    backgroundColor: '#E8F9F1',
    borderRadius: radius.sm,
    paddingVertical: 11,
    alignItems: 'center',
  },
  addressButtonText: {
    color: '#0A8B65',
    fontWeight: '800',
  },
});
