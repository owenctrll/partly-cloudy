import React, {useState} from 'react';
import {View, Text, Button} from 'react-native';

import {
  getIdToken,
  signOut,
} from '../services/auth';

export const DeveloperTestScreen = () => {
  const [message, setMessage] = useState('');

  const handleGetToken = async () => {
    try {
      const token = await getIdToken();

      setMessage(`Firebase ID token retrieved:\n${token}`);

      console.log('Firebase ID token:', token);
    } catch (error) {
      setMessage(`Could not get ID token: ${String(error)}`);
    }
  };

  const handleBackendAuthTest = async () => {
    try {
      const token = await getIdToken();

      const response = await fetch(
        'http://10.0.2.2:8080/api/auth-test',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const responseText = await response.text();

      setMessage(
        `Backend response (${response.status}): ${responseText}`,
      );
    } catch (error) {
      setMessage(
        `Backend authentication test failed: ${String(error)}`,
      );
    }
  };

  const handleGetUser = async () => {
    try {
      const token = await getIdToken();

      const response = await fetch(
        'http://10.0.2.2:8080/api/user',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const responseText = await response.text();

      setMessage(
        `User response (${response.status}): ${responseText}`,
      );
    } catch (error) {
      setMessage(`Could not get user: ${String(error)}`);
    }
  };

  const handleCreateLocation = async () => {
    try {
      const token = await getIdToken();

      const response = await fetch(
        'http://10.0.2.2:8080/api/locations',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            cityName: 'Stillwater',
            stateName: 'Oklahoma',
            latitude: 36.1156,
            longitude: -97.0584,
          }),
        },
      );

      const responseData = await response.json();

      setMessage(
        `Create location response (${response.status}): ${JSON.stringify(
          responseData,
        )}`,
      );
    } catch (error) {
      setMessage(`Could not create location: ${String(error)}`);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      setMessage('Signed out.');
    } catch (error) {
      setMessage(`Could not sign out: ${String(error)}`);
    }
  };

  return (
    <View style={{padding: 20}}>
      <Text>Developer Testing</Text>

      <Button
        title="Test Firebase ID Token"
        onPress={handleGetToken}
      />

      <Button
        title="Test Backend Authentication"
        onPress={handleBackendAuthTest}
      />

      <Button
        title="Get Firestore User"
        onPress={handleGetUser}
      />

      <Button
        title="Create Test Location"
        onPress={handleCreateLocation}
      />

      <Button
        title="Sign Out"
        onPress={handleSignOut}
      />

      <Text>{message}</Text>
    </View>
  );
};