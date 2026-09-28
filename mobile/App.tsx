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

// Old

/*

import React from 'react';
import { SafeAreaView, StatusBar } from 'react-native';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { colors } from './src/constants/theme';

*/
// Import the temporary Firebase Authentication test screen.
// import AuthTestScreen from './src/screens/AuthTestScreen';

// Import the temporary login screen for Firebase Authentication testing.
// import TempLoginScreen from './src/screens/TempLoginScreen';

// SPRINT 1: mounts only the dashboard, running against mock data
// (src/mocks/dashboardMockData.ts). No backend calls yet — see
// src/screens/DashboardScreen.tsx for what's deferred and why.
// function App() {
//  return (
//    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
//      <StatusBar barStyle="light-content"  />
//      <DashboardScreen />

//      {/* temporary Firebase Authentication test screen */}
//      {/*<AuthTestScreen /> */}

//      {/* temporary login screen for Firebase Authentication testing */}
//      {/* <TempLoginScreen /> */}
//    </SafeAreaView>
//  );
//}

//export default App;



// Old end

// New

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
  signOut,
} from '@react-native-firebase/auth';

// Login screen shown when the user is signed out.
import TempLoginScreen from './src/screens/TempLoginScreen';

// Import the Firebase ID-token function from our authentication service.
import {getIdToken} from './src/services/auth';

import { DashboardScreen } from './src/screens/DashboardScreen';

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

  // Test retrieving the Firebase ID token.
  const handleGetToken = async () => {
    try {
      // Ask our authentication service for the current
      // signed-in user's Firebase ID token.
      const token = await getIdToken();

      // Do NOT display the actual token.
      //
      // The token is a sensitive authentication credential.
      setTokenMessage('Firebase ID token retrieved successfully!');

      // Print only safe testing information.
      console.log('Firebase ID token retrieved successfully.');
      console.log('Token length:', token.length);
    } catch (error) {
      // Display an error if the token could not be retrieved.
      setTokenMessage(`Could not get ID token: ${String(error)}`);
    }
  };

    // This function tests whether the Spring Boot backend can authenticate the user using the Firebase ID token.
  const handleBackendAuthTest = async () => {
  try {
    // Get the Firebase ID token for the currently signed-in user.
    const token = await getIdToken();

    // Send the Firebase ID token to the Spring Boot backend.
    const response = await fetch(
      'http://10.0.2.2:8080/api/auth-test',
      {
        method: 'GET',

        // Send the token using the standard Authorization header.
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    // Read the backend response.
    const responseText = await response.text();

    // Display the result without displaying the actual token.
    setTokenMessage(
      `Backend response (${response.status}): ${responseText}`,
    );

    // Also print the result to Metro/React Native logs.
    console.log('Backend auth response:', response.status);
    console.log('Backend auth response body:', responseText);

  } catch (error) {
    // Handle token or network errors.
    setTokenMessage(
      `Backend authentication test failed: ${String(error)}`,
    );

    console.log('Backend authentication test failed:', error);
  }
  };

  const handleGetUser = async () => {
  try {
    // Get the Firebase ID token for the currently signed-in user.
    const token = await getIdToken();

    // Send the token to the backend.
    const response = await fetch(
      'http://10.0.2.2:8080/api/user',
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    // Read the backend response as JSON.
    const responseData = await response.json();

    // Display the result in the temporary signed-in screen.
    setTokenMessage(
      `User response (${response.status}): ${JSON.stringify(
        responseData,
      )}`,
    );

    // Print the response to Metro for easier debugging.
    console.log('User response:', response.status);
    console.log('User response body:', responseData);

  } catch (error) {

    // Display any error that occurs.
    setTokenMessage(
      `Could not retrieve user: ${String(error)}`,
    );

    console.log('Could not retrieve user:', error);
  }
  };

  // This function tests creating a location through the backend.
const handleCreateLocation = async () => {
  try {
    // Get the Firebase ID token for the currently signed-in user.
    const token = await getIdToken();

    // Send the location to the Spring Boot backend.
    const response = await fetch(
      'http://10.0.2.2:8080/api/locations',
      {
        // POST means we are creating new data.
        method: 'POST',

        // Send the Firebase token and tell the backend we are sending JSON.
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },

        // Send the location information as JSON.
        body: JSON.stringify({
          cityName: 'Stillwater',
          stateName: 'Oklahoma',
          latitude: 36.1156,
          longitude: -97.0584,
        }),
      },
    );

    // Read the backend response as JSON.
    const responseData = await response.json();

    // Show the result on the temporary test screen.
    setTokenMessage(
      `Create location response (${response.status}): ${JSON.stringify(
        responseData,
      )}`,
    );

    // Also print the response in Metro/Logcat.
    console.log('Create location response:', response.status);
    console.log('Create location response body:', responseData);

  } catch (error) {
    // Display an error if the request fails.
    setTokenMessage(
      `Could not create location: ${String(error)}`,
    );

    // Print the error for debugging.
    console.log('Could not create location:', error);
  }
  };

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

      {/* Show the dashboard when the user is signed in. */}
      {/*{user && <DashboardScreen />}*/}

      {/* Sign out button for testing purposes. */}
      {/* Show this temporary screen when a user is signed in. */}
      {user && (
        <SafeAreaView
          style={{
            flex: 1,
            justifyContent: 'center',
            padding: 20,
          }}>
          
          {/* Display the signed-in user's email. */}
          <Text
            style={{
              textAlign: 'center',
              fontSize: 20,
              marginBottom: 20,
            }}>
            Signed in as:
          </Text>

          <Text
            style={{
              textAlign: 'center',
              fontSize: 18,
              marginBottom: 30,
            }}>
            {user.email}
          </Text>

          {/*
            Test whether the mobile application can retrieve
            the Firebase ID token for the authenticated user.
          */}
          <Button
            title="Test Firebase ID Token"
            onPress={handleGetToken}
          />

          {/* Display the result of the ID-token test. */}
          <Text
            style={{
              textAlign: 'center',
              marginTop: 20,
              marginBottom: 20,
            }}>
            {tokenMessage}
          </Text>

          {/* Test whether the Spring Boot backend can authenticate the user using the Firebase ID token. */}
          <Button
            title="Test Backend Authentication"
            onPress={handleBackendAuthTest}
          />
          
          {/* Test whether the Spring Boot backend can retrieve the authenticated user's document using the Firebase ID token. */}
          <Button
            title="Get Firestore User"
            onPress={handleGetUser}
          />

          <Button
            title="Create Test Location"
            onPress={handleCreateLocation}
          />

          {/* Sign the user out of Firebase Authentication. */}
          <Button
            title="Sign Out"
            onPress={async () => {
              try {
                // Sign out from Firebase.
                await signOut(getAuth());
              } catch (error) {
                // Print an error if sign-out fails.
                console.error('Sign out failed:', error);
              }
            }}
          />
        </SafeAreaView>
      )}

    </SafeAreaView>
  );
}

export default App;

// New end
