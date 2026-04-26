import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { colors, radius, spacing } from '@/theme';

type Props = {
  navigation: any;
};

export function OnboardingScreen({ navigation }: Props) {
  return (
    <Screen>
      <View style={styles.heroCard}>
        <Text style={styles.badge}>#Zero Hunger Movement</Text>
        <Text style={styles.logo}>ZeroBite</Text>
        <Text style={styles.tagline}>Every Bite Matters</Text>
        <Text style={styles.description}>
          Platform redistribusi makanan cerdas untuk mengurangi food waste dan membantu orang yang membutuhkan.
        </Text>
      </View>

      <View style={styles.featureList}>
        <View style={styles.featureRow}>
          <View style={styles.featureDot} />
          <Text style={styles.featureItem}>Nearby resto deals berbasis lokasi</Text>
        </View>
        <View style={styles.featureRow}>
          <View style={styles.featureDot} />
          <Text style={styles.featureItem}>AI auto-tagging makanan dari foto</Text>
        </View>
        <View style={styles.featureRow}>
          <View style={styles.featureDot} />
          <Text style={styles.featureItem}>Claim FREE FOOD terkontrol dan adil</Text>
        </View>
        <View style={styles.featureRow}>
          <View style={styles.featureDot} />
          <Text style={styles.featureItem}>Verifikasi pickup dengan QR scanner</Text>
        </View>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>24/7</Text>
          <Text style={styles.kpiLabel}>Realtime Deals</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>AI</Text>
          <Text style={styles.kpiLabel}>Smart Assistance</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>QR</Text>
          <Text style={styles.kpiLabel}>Secure Claim</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.cta} onPress={() => navigation.navigate('Login')}>
        <Text style={styles.ctaText}>Mulai Sekarang</Text>
      </TouchableOpacity>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.lg,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    color: '#FFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    fontWeight: '700',
    fontSize: 12,
    marginBottom: spacing.sm,
  },
  logo: {
    color: colors.white,
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  tagline: {
    color: '#D9F5DD',
    marginTop: 4,
    fontSize: 18,
    fontWeight: '700',
  },
  description: {
    color: '#EEF7EF',
    marginTop: spacing.md,
    lineHeight: 22,
    fontSize: 15,
  },
  featureList: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderColor: colors.border,
    borderWidth: 1,
    marginTop: spacing.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  kpiValue: {
    color: colors.primary,
    fontWeight: '900',
    fontSize: 18,
  },
  kpiLabel: {
    color: '#666',
    fontWeight: '600',
    fontSize: 12,
    marginTop: 2,
  },
  featureItem: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    flex: 1,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  featureDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  cta: {
    marginTop: 'auto',
    marginBottom: spacing.lg,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaText: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '800',
  },
});
