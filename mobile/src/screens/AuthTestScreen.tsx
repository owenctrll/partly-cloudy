// Context: This file contains a temporary screen for testing Firebase Authentication.
// Contains code from Chatgpt

// Import React because this file contains a React component.
import React, {useState} from 'react';

// Import basic React Native components that we need to build
// a simple temporary authentication testing screen.
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  StyleSheet,
} from 'react-native';

// Import the authentication functions that we created in auth.ts.
// These functions handle communication with Firebase Authentication.
import {signUp, signIn, signOut, getCurrentUser} from '../services/auth';


// Define the authentication test screen.
function AuthTestScreen() {

  // Store whatever email the user types into the email text box.
  const [email, setEmail] = useState('');

  // Store whatever password the user types into the password text box.
  const [password, setPassword] = useState('');

  // Store a message that we can display to show whether
  // authentication succeeded or failed.
  const [message, setMessage] = useState('Not signed in');


  // This function is called when the user presses the Sign Up button.
  const handleSignUp = async () => {

    // Try to create a Firebase account using the email and password
    // entered by the user.
    try {
      const user = await signUp(email, password, 'Test User');

      // If Firebase successfully creates the account,
      // display the user's Firebase UID on the screen.
      setMessage(`Account created! UID: ${user.uid}`);

    } catch (error) {

      // If Firebase rejects the request, display an error message.
      // This is useful during testing so we can see what went wrong.
      setMessage(`Sign up failed: ${String(error)}`);
    }
  };


  // This function is called when the user presses the Sign In button.
  const handleSignIn = async () => {

    // Try to authenticate the user with Firebase.
    try {
      const user = await signIn(email, password);

      // If authentication succeeds, display the user's UID.
      setMessage(`Signed in! UID: ${user.uid}`);

    } catch (error) {

      // Display the Firebase error if authentication fails.
      setMessage(`Sign in failed: ${String(error)}`);
    }
  };


  // This function is called when the user presses the Sign Out button.
  const handleSignOut = async () => {

    // Try to sign the current Firebase user out.
    try {
      await signOut();

      // If sign-out succeeds, update the message.
      setMessage('Signed out successfully');

    } catch (error) {

      // Display the error if Firebase cannot sign the user out.
      setMessage(`Sign out failed: ${String(error)}`);
    }
  };


  // Check which Firebase user is currently signed in.
  const handleCheckUser = () => {

    // getCurrentUser() returns the current Firebase user,
    // or null if nobody is signed in.
    const user = getCurrentUser();

    // If a user exists, display their UID and email.
    if (user) {
      setMessage(`Current user: ${user.email}\nUID: ${user.uid}`);

    // Otherwise, tell us that nobody is signed in.
    } else {
      setMessage('No user is currently signed in');
    }
  };


  // Return the visual portion of our temporary test screen.
  return (
    <SafeAreaView style={styles.container}>

      {/* Screen title. */}
      <Text style={styles.title}>Firebase Authentication Test</Text>

      {/* Email input field. */}
      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      {/* Password input field. */}
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={true}
      />

      {/* Button that creates a new Firebase account. */}
      <Button title="Sign Up" onPress={handleSignUp} />

      {/* Add some spacing between buttons. */}
      <View style={styles.spacing} />

      {/* Button that signs an existing Firebase user in. */}
      <Button title="Sign In" onPress={handleSignIn} />

      <View style={styles.spacing} />

      {/* Button that checks the currently signed-in Firebase user. */}
      <Button title="Check Current User" onPress={handleCheckUser} />

      <View style={styles.spacing} />

      {/* Button that signs the current Firebase user out. */}
      <Button title="Sign Out" onPress={handleSignOut} />

      {/* Display the result of the authentication operation. */}
      <Text style={styles.message}>{message}</Text>

    </SafeAreaView>
  );
}


// Define the appearance of the temporary test screen.
const styles = StyleSheet.create({

  // Make the screen fill the available space
  // and add some padding around the contents.
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },

  // Style the screen title.
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
  },

  // Style the email and password input fields.
  input: {
    borderWidth: 1,
    borderColor: '#999',
    padding: 12,
    marginBottom: 15,
    borderRadius: 5,
  },

  // Create spacing between the buttons.
  spacing: {
    height: 10,
  },

  // Style the authentication result message.
  message: {
    marginTop: 30,
    fontSize: 16,
  },
});


// Make this screen available to other files that want to use it.
export default AuthTestScreen;