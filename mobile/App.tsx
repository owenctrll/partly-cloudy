/**
 * Partly Cloudy — mobile app entry point.
 *
 * This file decides which screen the user should see based on
 * whether Firebase Authentication says they are signed in.
 */

import React, {useEffect, useState} from 'react';
import {SafeAreaView, StatusBar, Text, Button} from 'react-native';

// Firebase Authentication functions.
import {
  getAuth,
  onAuthStateChanged,
} from '@react-native-firebase/auth';

// Login screen shown when the user is signed out.
import TempLoginScreen from './src/screens/TempLoginScreen';

import { DashboardScreen } from './src/screens/DashboardScreen';

import {DeveloperTestScreen} from './src/screens/DeveloperTestScreen';

// Set to true while testing Firebase/backend functionality.
// Set to false to use the normal dashboard.
const SHOW_DEVELOPER_TESTS = true;

function App() {
  // Stores the current Firebase user.
  // null means there is no signed-in user.
  const [user, setUser] = useState<any>(null);

  // Tracks whether Firebase is still checking
  // the authentication state.
  const [loading, setLoading] = useState(true);

  // Stores a temporary message for our ID-token test.
  const [tokenMessage, setTokenMessage] = useState('');

  useEffect(() => {
    // Get the Firebase Authentication instance.
    const auth = getAuth();

    // Listen for Firebase authentication changes.
    const unsubscribe = onAuthStateChanged(auth, currentUser => {
      // Store the current Firebase user.
      setUser(currentUser);

      // Firebase has finished checking the user.
      setLoading(false);
    });

    // Stop listening when this component is removed.
    return unsubscribe;
  }, []);

  // Display this while Firebase checks the login state.
  if (loading) {
    return (
      <SafeAreaView style={{flex: 1, justifyContent: 'center'}}>
        <Text style={{textAlign: 'center'}}>
          Checking authentication...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{flex: 1}}>
      <StatusBar barStyle="light-content" />

      {/* Show the login screen when nobody is signed in. */}
      {!user && <TempLoginScreen />}

      {/* Show the developer testing screen when testing is enabled. */}
      {user && SHOW_DEVELOPER_TESTS && <DeveloperTestScreen />}

      {/* Show the normal dashboard when developer testing is disabled. */}
      {user && !SHOW_DEVELOPER_TESTS && <DashboardScreen />}

    </SafeAreaView>
  );
}

export default App;

