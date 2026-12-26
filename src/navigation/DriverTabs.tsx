
import React, { useRef, useState } from 'react';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../components/AppHeader';
import { useLanguage } from '../context/LanguageContext';

import HomeScreen from '../screens/HomeScreen';
import RequestsScreen from '../screens/RequestsScreen';
import TripsScreen from '../screens/TripsScreen';
import PackagesScreen from '../screens/PackagesScreen';

const Tab = createMaterialTopTabNavigator();

export default function DriverTabs() {
  const { t } = useLanguage();
  const [isNavigating, setIsNavigating] = useState(false);
  const lastNavigationTime = useRef(0);
  const DEBOUNCE_DELAY = 600;

  const handleTabPress = (e: any) => {
    const now = Date.now();
    if (now - lastNavigationTime.current < DEBOUNCE_DELAY) {
      e.preventDefault();
      return;
    }
    lastNavigationTime.current = now;
    setIsNavigating(true);
    setTimeout(() => setIsNavigating(false), 500);
  };
  return (
    <SafeAreaView style={styles.container}>
      <AppHeader />
      <Tab.Navigator
        initialRouteName="REQUESTS"
        screenOptions={{
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.label,
          tabBarIndicatorStyle: styles.indicator,
        }}
        screenListeners={{
          tabPress: handleTabPress,
        }}
      >
        <Tab.Screen name="HOME" component={HomeScreen} options={{ tabBarLabel: t('nav.home', 'Home') }} />
        <Tab.Screen name="REQUESTS" component={RequestsScreen} options={{ tabBarLabel: t('nav.requests', 'Requests') }} />
        <Tab.Screen name="TRIPS" component={TripsScreen} options={{ tabBarLabel: t('nav.trips', 'Trips') }} />
        <Tab.Screen name="PACKAGES" component={PackagesScreen} options={{ tabBarLabel: t('nav.packages', 'Packages') }} />
      </Tab.Navigator>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },

  tabBar: {
    backgroundColor: '#fff',
    paddingTop: 10,          // ✅ FIX: moves tabs down
    elevation: 4,
  },

  label: {
    fontSize: 12,
    fontWeight: 'bold',
  },

  indicator: {
    backgroundColor: '#000',
  },
});