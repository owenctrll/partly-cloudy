import React, {useState} from 'react';
import {View, Text, Button, TextInput} from 'react-native';

import {
  getIdToken,
  signOut,
} from '../services/auth';
import { ScreenStackHeaderBackButtonImage } from 'react-native-screens';

export const DeveloperTestScreen = () => {
  const [message, setMessage] = useState('');
  const [testLocationId, setTestLocationId] = useState<string | null>(null);
  const [locationIdInput, setLocationIdInput] = useState('');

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
            placeId: 'test-place-Id',
            cityName: 'Stillwater',
            stateName: 'OK',
            latitude: 36.1156,
            longitude: -97.0584,
          }),
        },
      );

      const responseText = await response.text();
      let responseData: any;

      try {
        responseData = JSON.parse(responseText);
      } catch {
        responseData = responseText;
      }

      if (!response.ok) {
        setMessage(
          `Create location failed (${response.status}): ${responseText}`,
        );
        return;
      }

      if (!responseData.locationId) {
        setMessage(
          `Location created, but no location ID was returned: ${responseText}`,
        );
        return;
      }

      setTestLocationId(responseData.locationId);

      setMessage(
        `Test location created successfully.\nLocation ID: ${responseData.locationId}`,
      );
    } catch (error) {
      setMessage(`Could not create location: ${String(error)}`);
    }
  };

  const handleDeleteLocation = async () => {
  try {
    const token = await getIdToken();

    // Get the current user's saved locations from Firestore.
    const locationsResponse = await fetch(
      'http://10.0.2.2:8080/api/locations',
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (!locationsResponse.ok) {
      const responseText = await locationsResponse.text();
      setMessage(
        `Could not find test location (${locationsResponse.status}): ${responseText}`,
      );
      return;
    }

    const locations = await locationsResponse.json();

    // Find the test location created by the developer test button.
    const testLocation = locations.find(
      (location: any) =>
        location.placeId === 'test-place-Id' &&
        location.cityName === 'Stillwater' &&
        location.stateName === 'OK',
    );

    // Stop if the test location is not in Firestore.
    if (!testLocation) {
      setMessage('No test location exists in Firestore. Nothing was deleted.');
      setTestLocationId(null);
      return;
    }

    // Delete the matching location using its Firestore document ID.
    const deleteResponse = await fetch(
      `http://10.0.2.2:8080/api/locations/${encodeURIComponent(testLocation.id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (!deleteResponse.ok) {
      const responseText = await deleteResponse.text();
      setMessage(
        `Delete location failed (${deleteResponse.status}): ${responseText}`,
      );
      return;
    }

    setTestLocationId(null);
    setMessage('Test location deleted successfully.');
  } catch (error) {
    setMessage(`Could not delete test location: ${String(error)}`);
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

  const handleGetAllLocations = async () => {
    try {
      const token = await getIdToken();

      if (!token) {
        setMessage('Error: No Firebase ID token found.');
        return;
      }

      const response = await fetch(
        'http://10.0.2.2:8080/api/locations',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(`Error (${response.status}): ${JSON.stringify(data)}`);
        return;
      }

      setMessage(`All Locations:\n${JSON.stringify(data, null, 2)}`);
    } catch (error) {
      setMessage(`Get All Locations failed: ${String(error)}`);
    }
  };

  const handleGetOneLocation = async () => {
    const locationId = locationIdInput.trim();

    if (!locationId) {
      setMessage('Please enter a Location ID.');
      return;
    }

    try {
      const token = await getIdToken();

      if (!token) {
        setMessage('Error: No Firebase ID token found.');
        return;
      }

      const response = await fetch(
        `http://10.0.2.2:8080/api/locations/${encodeURIComponent(locationId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(`Error (${response.status}): ${JSON.stringify(data)}`);
        return;
      }

      setMessage(`Location Details:\n${JSON.stringify(data, null, 2)}`);
    } catch (error) {
      setMessage(`Get One Location failed: ${String(error)}`);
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
        title="Delete Test Location"
        onPress={handleDeleteLocation}
      />

      <TextInput
        placeholder="Enter Location ID"
        value={locationIdInput}
        onChangeText={setLocationIdInput}
        autoCapitalize="none"
      />

      <Button
        title="Get One Location"
        onPress={handleGetOneLocation}
      />

      <Button
        title="Get All Locations"
        onPress={handleGetAllLocations}
      />

      <Button
        title="Sign Out"
        onPress={handleSignOut}
      />

      <Text>{message}</Text>
    </View>
  );
};