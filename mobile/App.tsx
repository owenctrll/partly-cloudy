/**
 * Partly Cloudy — mobile app entry point.
 *
 * This file decides which screen the user should see based on
 * whether Firebase Authentication says they are signed in.
 */

import React, {useEffect, useState} from 'react';
import {StatusBar, View, Text } from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

// Firebase Authentication functions.
import {
  getAuth,
  onAuthStateChanged,
} from '@react-native-firebase/auth';

// Login screen shown when the user is signed out.
import {LoginScreen} from './src/screens/LoginScreen';

import {DeveloperTestScreen} from './src/screens/DeveloperTestScreen';

// Normal application navigation.
import {AppNavigator} from './src/navigation/AppNavigator';
import {ThemeProvider, useScreenTopColor, useTheme} from './src/theme/ThemeContext';
import {NotificationSettingsProvider} from './src/settings/NotificationSettingsContext';
import {DashboardSettingsProvider} from './src/settings/DashboardSettingsContext';
import {LocationsProvider} from './src/locations/LocationsContext';

// Import the backend user creation function.
import {ensureBackendUser} from './src/services/auth';

// Set to true while testing Firebase/backend functionality.
// Set to false to use the normal application navigation.
const SHOW_DEVELOPER_TESTS = false;

function AppContent() {
  const {colors, scheme} = useTheme();
  // The strip behind the status bar matches the top of the focused screen,
  // which may be tinted by its sky (see useClaimScreenTint).
  const topColor = useScreenTopColor();
  const insets = useSafeAreaInsets();

  // Stores the current Firebase user.
  // null means there is no signed-in user.
  const [user, setUser] = useState<any>(null);

  // Tracks whether Firebase is still checking
  // the authentication state.
  const [loading, setLoading] = useState(true);

  // Tracks whether the backend user creation failed.
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    // Get the Firebase Authentication instance.
    const auth = getAuth();

    // Listen for Firebase authentication changes.
    const unsubscribe = onAuthStateChanged(auth, async currentUser => {
      // Store the current Firebase user.
      setUser(currentUser);
      setProfileError(null);

      if (!currentUser) {
        // If the user is signed out, we don't need to check the backend.
        setLoading(false);
        return;
      }

      // Keep the loading state while we check if the backend user exists.
      setLoading(true);

      try {
        // Ensure the backend user exists for the signed-in Firebase user.
        await ensureBackendUser();
      } catch (error) {
        console.error('Backend profile initialization failed:', error);

        setProfileError(
        error instanceof Error
          ? error.message
          : 'Could not initialize your account.',
        );
      } finally {
        // Backend check is complete.
        setLoading(false);
      }
    });

    // Stop listening when this component is removed.
    return unsubscribe;
  }, []);

  const retryProfileInitialization = async () => {
    setLoading(true);
    setProfileError(null);

    try {
      await ensureBackendUser();
    } catch (error) {
      console.error('Backend profile initialization failed:', error);

      setProfileError(
        error instanceof Error
          ? error.message
          : 'Could not initialize your account.',
      );
    } finally {
      setLoading(false);
    }
  };

  // Display this while Firebase checks the login state.
  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: 'center',
        }}
      />
    );
  }

  return (
    <>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />

      <View style={{height: insets.top, backgroundColor: topColor}} />
      <SafeAreaView
        edges={['left', 'right', 'bottom']}
        style={{
          flex: 1,
          backgroundColor: colors.background,
        }}>
        {/* Show the login screen when nobody is signed in. */}
        {!user && <LoginScreen />}

        {/* Show an error if the backend profile could not be initialized. */}
        {user && profileError && (
          <View
            style={{
              flex: 1,
              justifyContent: 'center',
              padding: 24,
            }}>
            <Text style={{fontSize: 18, fontWeight: 'bold', marginBottom: 12}}>
              Couldn’t load your account
            </Text>

            <Text style={{marginBottom: 20}}>
              {profileError}
            </Text>

            <Text
              onPress={retryProfileInitialization}
              style={{fontSize: 16, fontWeight: 'bold'}}>
              Try again
            </Text>
          </View>
        )}

        {/* Show the developer testing screen when testing is enabled. */}
        {user && !profileError && !loading && SHOW_DEVELOPER_TESTS && <DeveloperTestScreen />}

        {/* Show the normal application navigation when developer
            testing is disabled. */}
        {user && !profileError && !loading && !SHOW_DEVELOPER_TESTS && (
          <NotificationSettingsProvider key={user.uid}>
            <DashboardSettingsProvider>
              <LocationsProvider>
                <AppNavigator />
             </LocationsProvider>
           </DashboardSettingsProvider>
         </NotificationSettingsProvider>
        )}
      </SafeAreaView>
    </>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
          <AppContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;