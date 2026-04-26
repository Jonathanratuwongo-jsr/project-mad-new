import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '@/contexts/AuthContext';
import { colors } from '@/theme';
import type { RestaurantDeal, UserRole } from '@/types';
import { DetailScreen } from '@/screens/DetailScreen';
import { EligibilityScreen } from '@/screens/EligibilityScreen';
import { ClaimSchedulerScreen } from '@/screens/ClaimSchedulerScreen';
import { HistoryScreen } from '@/screens/HistoryScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { LoginScreen } from '@/screens/LoginScreen';
import { LogoutScreen } from '@/screens/LogoutScreen';
import { AdminScreen } from '@/screens/AdminScreen';
import { MapScreen } from '@/screens/MapScreen';
import { OnboardingScreen } from '@/screens/OnboardingScreen';
import { QRCodeScreen } from '@/screens/QRCodeScreen';
import { RegisterScreen } from '@/screens/RegisterScreen';
import { ChatbotScreen } from '@/screens/ChatbotScreen';
import { ProviderScanScreen } from '@/screens/ProviderScanScreen';
import { ProviderDashboardScreen } from '@/screens/ProviderDashboardScreen';

export type RootStackParamList = {
  Onboarding: undefined;
  Login: undefined;
  Register: undefined;
  Eligibility: {
    name: string;
    email: string;
    password: string;
    type: UserRole;
    income: number;
    dependents: number;
    employmentStatus: string;
    address: string;
  };
  Home: undefined;
  Detail: {
    deal: RestaurantDeal;
    orderId?: string;
  };
  QRCode: {
    orderId: string;
  };
  History: undefined;
  ClaimScheduler: undefined;
  Logout: undefined;
  Admin: undefined;
  Map: undefined;
  Chatbot: undefined;
  ProviderScan: undefined;
  ProviderDashboard: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function AuthStack() {
  return (
    <Stack.Navigator
      initialRouteName="Onboarding"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="Eligibility" component={EligibilityScreen} />
    </Stack.Navigator>
  );
}

function AppStack() {
  const { user } = useAuth();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Detail" component={DetailScreen} />
      <Stack.Screen name="QRCode" component={QRCodeScreen} />
      <Stack.Screen name="History" component={HistoryScreen} />
      <Stack.Screen name="ClaimScheduler" component={ClaimSchedulerScreen} />
      <Stack.Screen name="Logout" component={LogoutScreen} />
      <Stack.Screen name="Map" component={MapScreen} />
      <Stack.Screen name="Chatbot" component={ChatbotScreen} />
      <Stack.Screen name="ProviderScan" component={ProviderScanScreen} />
      <Stack.Screen name="ProviderDashboard" component={ProviderDashboardScreen} />
      {user?.type === 'admin' ? <Stack.Screen name="Admin" component={AdminScreen} /> : null}
    </Stack.Navigator>
  );
}

export function RootNavigator() {
  const { user } = useAuth();

  return (
    <NavigationContainer>
      {user ? <AppStack /> : <AuthStack />}
    </NavigationContainer>
  );
}
