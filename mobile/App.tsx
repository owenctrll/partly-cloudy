/**
 * Partly Cloudy — mobile app entry point.
 * @format
 */

/** Backend connectivity smoke test (prior version, kept for reference —
 * this confirmed the RN app could reach the Spring Boot backend on the
 * Android emulator's host alias. Worth re-running after any backend or
 * emulator networking change.
import React, {useEffect, useState} from 'react';
import {SafeAreaView, Text, StyleSheet} from 'react-native';

function App() {
  const [message, setMessage] = useState('Connecting to backend...');

  useEffect(() => {
    fetch('http://10.0.2.2:8080/api/test')
      .then(response => response.text())
      .then(data => {
        setMessage(data);
      })
      .catch(error => {
        console.error(error);
        setMessage('Could not connect to backend');
      });
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Partly Cloudy</Text>
      <Text style={styles.message}>{message}</Text>
    </SafeAreaView>
  );
}
*/

import React from 'react';
import { SafeAreaView, StatusBar } from 'react-native';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { colors } from './src/constants/theme';

// SPRINT 1: mounts only the dashboard, running against mock data
// (src/mocks/dashboardMockData.ts). No backend calls yet — see
// src/screens/DashboardScreen.tsx for what's deferred and why.
function App() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />
      <DashboardScreen />
    </SafeAreaView>
  );
}

export default App;
