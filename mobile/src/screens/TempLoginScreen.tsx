// Context: Temporary Firebase Authentication login screen.
// This screen demonstrates the functionality that the final frontend
// login/signup screen will need to provide.
// Contains code from Chatgpt
// The frontend team can replace the visual design later while keeping
// the Firebase authentication calls and error handling.

// Import React because this file contains a React component.
// useState lets us store information that changes while the user
// interacts with the screen.
import React, {useState} from 'react';

// Import the React Native components needed to build the screen.
import {
  SafeAreaView,
  Text,
  TextInput,
  Button,
  StyleSheet,
  View,
} from 'react-native';

// Import the Firebase authentication functions created in services/auth.ts.
//
// These functions keep the Firebase-specific code separate from the
// visual login screen. The final frontend can use the same functions
// without needing to know how Firebase itself works.
import {signIn, signUp, getIdToken} from '../services/auth';


// Define the TempLoginScreen React component.
function TempLoginScreen() {

  // Store the email currently entered by the user.
  //
  // The value is updated every time the user types into the email field.
  // The final login screen will need this information when calling
  // Firebase's sign-in or sign-up functions.
  const [email, setEmail] = useState('');

  // Store the password currently entered by the user.
  //
  // The password is kept in component state so it can be passed to
  // Firebase when the user presses Sign In or Create Account.
  const [password, setPassword] = useState('');

  // Store a message that can be displayed to the user.
  //
  // This can be used for successful authentication messages as well
  // as Firebase error messages.
  const [message, setMessage] = useState('');


  // This function runs when the user presses the Sign In button.
  const handleSignIn = async () => {

    // Try to sign the user into their existing Firebase account.
    //
    // "await" waits for Firebase to finish before continuing.
    try {
      // Send the email and password to our authentication service.
      //
      // auth.ts handles the actual Firebase Authentication request.
      await signIn(email, password);

      // If signIn() finishes without throwing an error,
      // Firebase successfully authenticated the user.
      setMessage('Sign in successful!');

    } catch (error) {

      // Firebase throws an error if authentication fails.
      //
      // Examples include an incorrect password, an account that
      // does not exist, or an invalid email address.
      //
      // The final frontend can replace this with a nicer user-facing
      // error message instead of displaying the raw Firebase error.
      setMessage(`Sign in failed: ${String(error)}`);
    }
  };


  // This function runs when the user presses Create Account.
  const handleSignUp = async () => {

    // Try to create a new Firebase Authentication account.
    try {
      // Send the email and password to our authentication service.
      //
      // auth.ts then sends these values to Firebase.
      await signUp(email, password);

      // If Firebase successfully creates the account,
      // tell the user that registration succeeded.
      setMessage('Account created successfully!');

    } catch (error) {

      // Firebase throws an error if account creation fails.
      //
      // The final frontend can convert these errors into messages
      // that are easier for users to understand.
      setMessage(`Sign up failed: ${String(error)}`);
    }
  };

  // This function runs when the user presses Test Firebase ID Token.
  const handleGetToken = async () => {
    // Try to retrieve the ID token for the currently signed-in user.
    try {
      // Ask Firebase for the current user's ID token.
      const token = await getIdToken();

      // We intentionally do NOT display the actual token.
      // The token is a sensitive authentication credential.
      setMessage('Firebase ID token retrieved successfully!');

      // Print only a confirmation message for testing.
      console.log('Firebase ID token retrieved successfully.');

      // Prevent an unused-variable warning for the temporary test.
      console.log('Token length:', token.length);
    } catch (error) {
      // This can happen if nobody is signed in or Firebase
      // cannot retrieve the token.
      setMessage(`Could not get ID token: ${String(error)}`);
    }
  };


  // Render the visual portion of the login screen.
  return (
    <SafeAreaView style={styles.container}>

      {/* Display the application name at the top of the screen. */}
      <Text style={styles.title}>Partly Cloudy</Text>


      {/* Email input field. */}
      <TextInput
        // Apply the input styling defined below.
        style={styles.input}

        // Show a hint when the field is empty.
        placeholder="Email"

        // Connect the TextInput to the email state variable.
        // This means the input always contains the current email value.
        value={email}

        // Update the email state whenever the user types.
        onChangeText={setEmail}

        // Tell the keyboard that this field is intended for an email address.
        keyboardType="email-address"

        // Prevent React Native from automatically capitalizing the email.
        autoCapitalize="none"
      />


      {/* Password input field. */}
      <TextInput
        // Apply the same input styling.
        style={styles.input}

        // Show a hint when the field is empty.
        placeholder="Password"

        // Connect the TextInput to the password state variable.
        value={password}

        // Update the password state whenever the user types.
        onChangeText={setPassword}

        // Hide the password characters instead of displaying them normally.
        secureTextEntry
      />


      {/* Container used to add spacing around the Sign In button. */}
      <View style={styles.button}>

        {/* 
          Sign In calls handleSignIn().
          
          handleSignIn() then calls signIn() from auth.ts,
          which communicates with Firebase Authentication.
        */}
        <Button
          title="Sign In"
          onPress={handleSignIn}
        />

      </View>


      <View style={styles.button}>
        {/* Temporary button used to test Firebase ID-token retrieval. */}
        <Button
          title="Test Firebase ID Token"
          onPress={handleGetToken}
        />
      </View>


      {/*
        Display the current authentication result.

        This temporary implementation shows simple text such as:
          "Sign in successful!"
          "Account created successfully!"
          "Sign in failed: ..."

        The final frontend can replace this with a styled error message,
        alert, popup, or other UI.
      */}
      <Text style={styles.message}>{message}</Text>

    </SafeAreaView>
  );
}


// Define the appearance of the login screen.
const styles = StyleSheet.create({

  // Main screen container.
  //
  // flex: 1 makes the screen fill the available space.
  // padding gives the controls space from the screen edges.
  // justifyContent centers the login form vertically.
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },


  // Style the application title.
  title: {
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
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


  // Add spacing around the buttons.
  button: {
    marginBottom: 10,
  },


  // Style the authentication status/error message.
  message: {
    marginTop: 20,
    textAlign: 'center',
  },
});


// Export LoginScreen so App.tsx can display it.
//
// The frontend team can keep this export even when they redesign
// the visual appearance of the screen.
export default TempLoginScreen;