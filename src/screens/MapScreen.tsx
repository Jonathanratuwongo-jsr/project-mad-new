import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Location from 'expo-location';
import MapView, { Marker } from 'react-native-maps';
import { colors, radius, spacing } from '@/theme';
import { runConvexQuery } from '@/lib/convexClient';

type Props = {
  navigation: any;
};

export function MapScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [providers, setProviders] = useState<Array<{ _id: string; name: string; lat: number; lng: number; distanceKm: number }>>([]);

  useEffect(() => {
    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') return;
        const pos = await Location.getCurrentPositionAsync({});
        const current = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setLocation(current);
        const nearby = await runConvexQuery('providers:nearby', {
          lat: current.latitude,
          lng: current.longitude,
          radiusKm: 15,
        });
        setProviders(nearby as Array<{ _id: string; name: string; lat: number; lng: number; distanceKm: number }>);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
      {loading || !location ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.infoText}>Loading map...</Text>
        </View>
      ) : (
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: location.latitude,
            longitude: location.longitude,
            latitudeDelta: 0.08,
            longitudeDelta: 0.08,
          }}
        >
          <Marker coordinate={{ latitude: location.latitude, longitude: location.longitude }} title="You are here" />
          {providers.map((provider) => (
            <Marker
              key={provider._id}
              coordinate={{ latitude: provider.lat, longitude: provider.lng }}
              title={provider.name}
              description={`${provider.distanceKm.toFixed(1)} km`}
            />
          ))}
        </MapView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  backButton: {
    backgroundColor: colors.primary,
    minHeight: 44,
    minWidth: 100,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    color: colors.white,
    fontWeight: '700',
  },
  map: { flex: 1 },
  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  infoTitle: {
    color: colors.text,
    fontWeight: '800',
    marginBottom: 4,
  },
  infoText: {
    color: colors.muted,
    lineHeight: 20,
  },
  placeholderCard: { display: 'none' },
  placeholderTitle: { display: 'none' },
  placeholderText: { display: 'none' },
  homeButton: { display: 'none' },
  homeButtonText: { display: 'none' },
});
