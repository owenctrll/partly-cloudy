// Context: This file contains functions that interact with Firebase Authentication.
// Contains code from Chatgpt

// Import Firebase Authentication from React Native Firebase.
// This gives our app access to Firebase's sign-up, sign-in, sign-out,
// and current-user functionality.
//import auth from '@react-native-firebase/auth';

// Import the Firebase Authentication functions we need.
// React Native Firebase's current Auth API uses the modular functions.
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser as firebaseDeleteUser,
  updateProfile,

  // Import the modular Firebase ID token function.
  getIdToken as firebaseGetIdToken,
} from '@react-native-firebase/auth';
import { API_BASE_URL } from '../constants/api';
import { stopPushOnThisDevice } from './pushNotifications';

// Import the NotificationSettings type structure from the types file.
import type { NotificationSettings } from '../types';

// Get the Firebase Authentication instance for the default Firebase app.
const auth = getAuth();

// Login

// Creates a new Firebase Authentication account using an email and password.
// The email and password come from the screen that calls this function.
export const signUp = async (email: string, password: string, displayName: string) => {

  // createUserWithEmailAndPassword() sends the email and password to Firebase.
  // Firebase checks the information and creates a new authentication account.
  //
  // "await" pauses this function until Firebase finishes the operation.
  // The result contains information about the newly created user.
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password,
  );

  await updateProfile(userCredential.user, {
    displayName: displayName.trim(),
  });

  // After creating the account, reload the user to ensure the display name is updated.
  await userCredential.user.reload();

  // Return the Firebase user object to whatever part of the app
  // called signUp().
  //
  // This gives us information such as the user's Firebase UID and email.
  return userCredential.user;
};


// Signs an existing user into Firebase using their email and password.
export const signIn = async (email: string, password: string) => {

  // Sends the user's login information to Firebase.
  // Firebase checks whether the email and password are valid.
  const userCredential = await signInWithEmailAndPassword(
    auth,
    email,
    password,
  );

  // Return the authenticated Firebase user.
  return userCredential.user;
};


// Emails a password reset link from Firebase. An address with no account
// counts as sent too, so the screen never says which emails have accounts.
// Emails aren't verified at sign-up, so a made-up address simply never
// gets the link.
export const sendPasswordReset = async (email: string) => {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    if ((error as { code?: string })?.code !== 'auth/user-not-found') {
      throw error;
    }
  }
};


// Signs the currently authenticated user out of Firebase.
export const signOut = async () => {

  // Tells Firebase to end the current authentication session.
  // After this finishes, auth().currentUser will be null.
  await firebaseSignOut(auth);

  // Not awaited: it can be slow with a bad signal, and the login screen
  // shouldn't have to wait for it.
  stopPushOnThisDevice();
};


// Gets the user who is currently signed in.
export const getCurrentUser = () => {

  // Firebase keeps track of the current authentication state.
  // If someone is signed in, this returns their User object.
  // If nobody is signed in, this returns null.
  return auth.currentUser;
};

// Login End

// Gets the Firebase ID token for the currently signed-in user.
// The backend will eventually use this token to verify the user's identity.
export const getIdToken = async () => {

  // Get the currently signed-in Firebase user.
  const user = auth.currentUser;

  // If there is no signed-in user, there is no token to retrieve.
  if (!user) {
    throw new Error('No user is currently signed in.');
  }

  // Ask Firebase for the ID token belonging to this user.
  //
  // firebaseGetIdToken() is the modular React Native Firebase function.
  // We pass the current Firebase User object to it.
  const token = await firebaseGetIdToken(user);

  // Return the token to the screen that requested it.
  return token;
};

// Creates the authenticated user's document in the backend Firestore database.
export const createBackendUser = async (displayName: string) => {

  // Get the Firebase ID token for the currently signed-in user.
  const token = await getIdToken();

  // The backend stores the email alongside the username, so send the
  // address Firebase has for this account.
  const email = auth.currentUser?.email;

  // Send the Firebase ID token to the Spring Boot backend.
  const response = await fetch(
    `${API_BASE_URL}/api/users`,
    {
      // POST tells the backend that we want to create a user document.
      method: 'POST',

      // Send the Firebase ID token using the Authorization header.
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },

      // The backend's UserController requires both fields.
      body: JSON.stringify({
        username: displayName,
        email: email,
      }),
    },
  );

  // Convert the backend response into JSON.
  const responseData = await response.json();

  // If the backend returned an error, throw it so the
  // screen can display the problem.
  if (!response.ok) {
    throw new Error(
      responseData.message || 'Could not create backend user.',
    );
  }

  // Return the successful backend response.
  return responseData;
};

// Gets the signed-in user's profile from the backend Firestore database.
// The name entered at sign-up is stored there as displayName.
export const fetchBackendUser = async () => {

  // Get the Firebase ID token for the currently signed-in user.
  const token = await getIdToken();

  // GET /api/users/me finds the user from the token, not the URL.
  const response = await fetch(
    `${API_BASE_URL}/api/users/me`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  // 404 means this account has no profile document yet.
  if (!response.ok) {
    throw new Error(`Could not load backend user (${response.status}).`);
  }

  return (await response.json()) as { displayName?: string; email?: string };
};

// Makes sure the signed-in Firebase user has a backend Firestore profile.
export const ensureBackendUser = async () => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('No user is currently signed in.');
  }

  try {
    // First, check whether the backend profile already exists.
    return await fetchBackendUser();
  } catch (error) {
    // Only create a profile when the backend confirms it is missing.
    if (
      !(error instanceof Error) ||
      !error.message.includes('(404)')
    ) {
      throw error;
    }

    const displayName =
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'User';

    await createBackendUser(displayName);

    // Confirm that the profile was created successfully.
    return await fetchBackendUser();
  }
};

// Changes the signed-in user's display name in the backend Firestore database.
export const updateBackendDisplayName = async (displayName: string) => {

  // Get the Firebase ID token for the currently signed-in user.
  const token = await getIdToken();

  // PUT /api/users/me requires the email too, so resend the
  // address Firebase has for this account.
  const email = auth.currentUser?.email;

  const response = await fetch(
    `${API_BASE_URL}/api/users/me`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: displayName,
        email: email,
      }),
    },
  );

  // If the backend rejected the change, throw its message so the
  // screen can display the problem.
  if (!response.ok) {
    const responseData = await response.json().catch(() => ({}));
    throw new Error(responseData.message || `Could not update name (${response.status}).`);
  }
};

// Permanently deletes the signed-in user's backend data and sign-in account.
// On success, App.tsx's onAuthStateChanged swaps back to the login screen.
export const deleteAccount = async (password: string) => {
  const user = auth.currentUser;
  if (!user?.email) {
    throw new Error('No user is currently signed in.');
  }

  // Firebase only deletes an account after a recent sign-in. Checking the
  // password first also means a wrong one stops before anything is removed.
  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, password),
  );

  // The backend needs a valid token, so its data has to go before the Firebase
  // account. If the second step fails, trying again still finishes the job,
  // because a 404 here means the profile is already gone.
  const token = await getIdToken();
  const response = await fetch(
    `${API_BASE_URL}/api/users/me`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok && response.status !== 404) {
    throw new Error(`Could not delete backend user (${response.status}).`);
  }

  await firebaseDeleteUser(user);
  stopPushOnThisDevice();
};

// Words for the delete account form. Anything unexpected gets the general
// message, since raw network and server errors don't help the person here.
const DELETE_ACCOUNT_ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'That password isn’t right.',
  'auth/wrong-password': 'That password isn’t right.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/network-request-failed': 'Couldn’t reach the server. Check your connection.',
};

export const deleteAccountErrorMessage = (error: unknown): string => {
  const code = (error as { code?: string })?.code;
  return (
    (code && DELETE_ACCOUNT_ERRORS[code]) ||
    'Couldn’t delete your account. Check your connection and try again.'
  );
};

// Gets the signed-in user's notification settings from Firestore.
export const fetchNotificationSettings = async (): Promise<NotificationSettings> => {
  // Get the Firebase ID token to authenticate the request.
  const token = await getIdToken();

  // Ask the backend for this user's saved notification settings.
  const response = await fetch(
    `${API_BASE_URL}/api/users/me/notification-settings`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  // If the request failed, report the error.
  if (!response.ok) {
    const responseData = await response.json().catch(() => ({}));
    throw new Error(
      responseData.message ||
      `Could not load notification settings (${response.status}).`,
    );
  }

  // Return the settings received from the backend.
  return (await response.json()) as NotificationSettings;
};


// Saves the user's complete notification settings to Firestore.
export const updateNotificationSettings = async (
  settings: NotificationSettings,
): Promise<void> => {
  // Get the Firebase ID token to authenticate the request.
  const token = await getIdToken();

  // Send all notification settings to the backend.
  const response = await fetch(
    `${API_BASE_URL}/api/users/me/notification-settings`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(settings),
    },
  );

  // If the backend rejected the request, report the error.
  if (!response.ok) {
    const responseData = await response.json().catch(() => ({}));
    throw new Error(
      responseData.message ||
      `Could not save notification settings (${response.status}).`,
    );
  }
};

// Tells the backend where to send this user's push notifications.
export const registerDeviceToken = async (
  deviceId: string,
  fcmToken: string,
): Promise<void> => {
  const token = await getIdToken();

  const response = await fetch(
    `${API_BASE_URL}/api/users/me/device-token`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ deviceId, fcmToken }),
    },
  );

  if (!response.ok) {
    throw new Error(`Could not register this device (${response.status}).`);
  }
};

// async --> process that takes time to complete, so we don't want to block the rest of the app while waiting for it to finish. Instead, we "await" the result and continue when it's ready
// await --> pauses the execution of the function until the asynchronous operation is complete. It allows us to write asynchronous code in a more synchronous style, making it easier to read and understand.

// export so other areas can use these functions (frontend screens, etc.)