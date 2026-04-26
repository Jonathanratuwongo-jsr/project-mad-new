import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import type { Food } from '@/types';

type Props = {
  food: Food;
  distanceText?: string;
  showClaim?: boolean;
  showDelete?: boolean;
  onClaim?: (food: Food) => void;
  onDelete?: (food: Food) => void;
};

export function FoodCard({ food, distanceText, showClaim, showDelete, onClaim, onDelete }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{food.name}</Text>
          <Text style={styles.meta}>
            {food.isFreeFood ? 'FREE FOOD' : `${food.discount}% OFF`}
          </Text>
          <Text style={styles.cuisine}>
            {food.cuisine === 'western' ? 'Western' : 'Indonesia'} {food.category ? `• ${food.category}` : ''}
          </Text>
          {food.description ? (
            <Text style={styles.description} numberOfLines={2}>{food.description}</Text>
          ) : null}
          {food.allergens && food.allergens.toLowerCase() !== 'tidak ada' ? (
            <Text style={styles.allergens}>⚠️ {food.allergens}</Text>
          ) : null}
          <Text style={styles.coord}>
            {food.lat.toFixed(5)}, {food.lng.toFixed(5)}
          </Text>
          {distanceText ? <Text style={styles.distance}>{distanceText}</Text> : null}
        </View>
        <View style={[styles.badge, food.isFreeFood ? styles.badgeFree : styles.badgeDiscount]}>
          <Text style={styles.badgeText}>{food.isFreeFood ? 'FREE FOOD' : 'DISCOUNT'}</Text>
        </View>
      </View>

      {(showClaim || showDelete) && (
        <View style={styles.actions}>
          {showClaim ? (
            <TouchableOpacity style={styles.primaryButton} onPress={() => onClaim?.(food)}>
              <Text style={styles.primaryButtonText}>Claim</Text>
            </TouchableOpacity>
          ) : null}
          {showDelete ? (
            <TouchableOpacity style={styles.deleteButton} onPress={() => onDelete?.(food)}>
              <Text style={styles.primaryButtonText}>Delete</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  name: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  meta: {
    color: colors.primary,
    fontWeight: '700',
    marginBottom: 4,
  },
  coord: {
    color: colors.muted,
    fontSize: 12,
  },
  cuisine: {
    color: colors.muted,
    fontWeight: '600',
    marginBottom: 4,
  },
  distance: {
    color: colors.accent,
    marginTop: 4,
    fontWeight: '600',
  },
  description: {
    color: colors.text,
    fontSize: 13,
    marginBottom: 4,
  },
  allergens: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  badgeFree: {
    backgroundColor: colors.primary,
  },
  badgeDiscount: {
    backgroundColor: colors.accent,
  },
  badgeText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: colors.danger,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.white,
    fontWeight: '700',
  },
});
