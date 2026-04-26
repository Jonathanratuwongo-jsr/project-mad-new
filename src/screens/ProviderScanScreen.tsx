import React from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { runConvexMutation } from '@/lib/convexClient';
import { colors, radius, spacing } from '@/theme';

type Props = {
  navigation: any;
};

export function ProviderScanScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [processingScan, setProcessingScan] = React.useState(false);

  const onRequestCameraPermission = async () => {
    const result = await requestPermission();
    if (!result.granted) {
      Alert.alert('Izin kamera ditolak', 'Aktifkan izin kamera dari Settings untuk scan QR pembeli.', [
        { text: 'Nanti', style: 'cancel' },
        { text: 'Buka Settings', onPress: () => Linking.openSettings() },
      ]);
    }
  };

  const onScan = async ({ data }: { data: string }) => {
    if (processingScan || !user?._id) return;
    setProcessingScan(true);
    try {
      if (user.type !== 'provider' && user.type !== 'admin') {
        throw new Error('Hanya provider yang bisa scan.');
      }
      await runConvexMutation('orders:verifyByCode', {
        claimCode: data,
        scannerUserId: user._id,
      });
      Alert.alert('Berhasil', 'QR pembeli valid. Order sudah di-approve untuk di-claim.');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Scan gagal', error instanceof Error ? error.message : 'Coba lagi.');
      setProcessingScan(false);
    }
  };

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.title}>Provider Scan</Text>
        <Text style={styles.subtitle}>Scan QR dari pembeli untuk meng-approve pesanan sebelum claim.</Text>

        {!permission?.granted ? (
          <View>
            <TouchableOpacity style={styles.button} onPress={onRequestCameraPermission}>
              <Text style={styles.buttonText}>Izinkan Kamera</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.settingsButton} onPress={() => Linking.openSettings()}>
              <Text style={styles.settingsText}>Buka Settings HP</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <CameraView
            style={styles.scanner}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={processingScan ? undefined : onScan}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    padding: spacing.lg,
  },
  title: {
    color: '#111',
    fontSize: 28,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: spacing.sm,
    color: '#666',
    lineHeight: 20,
  },
  scanner: {
    marginTop: spacing.md,
    height: 280,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  button: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFF',
    fontWeight: '800',
  },
  settingsButton: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  settingsText: {
    color: colors.accent,
    fontWeight: '800',
  },
});
