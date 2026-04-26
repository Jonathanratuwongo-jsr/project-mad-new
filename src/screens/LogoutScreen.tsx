import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { colors, radius, spacing } from '@/theme';

export function LogoutScreen() {
  const { user, signOut } = useAuth();

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.title}>Profile</Text>
        <Text style={styles.subtitle}>Data diri akun Anda:</Text>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Nama: {user?.name ?? '-'}</Text>
          <Text style={styles.infoText}>Email: {user?.email ?? '-'}</Text>
          <Text style={styles.infoText}>Role: {user?.type ?? '-'}</Text>
          <Text style={styles.infoText}>Income: {user?.income ?? 0}</Text>
          <Text style={styles.infoText}>Dependents: {user?.dependents ?? 0}</Text>
          <Text style={styles.infoText}>Employment: {user?.employmentStatus ?? '-'}</Text>
          <Text style={styles.infoText}>Eligibility: {user?.eligibilityStatus ?? '-'}</Text>
        </View>

        <TouchableOpacity style={styles.primaryButton} onPress={signOut}>
          <Text style={styles.primaryButtonText}>Logout Sekarang</Text>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.xl,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  title: {
    color: '#111',
    fontWeight: '900',
    fontSize: 32,
  },
  subtitle: {
    color: '#666',
    marginTop: spacing.sm,
    lineHeight: 21,
  },
  infoBox: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    backgroundColor: '#FAFAFA',
  },
  infoText: {
    color: '#222',
    fontWeight: '600',
  },
  primaryButton: {
    marginTop: spacing.lg,
    backgroundColor: '#0B0B0B',
    borderRadius: radius.sm,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 16,
  },
});
