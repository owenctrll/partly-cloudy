/**
 * @format
 */

import { AppRegistry } from 'react-native';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import App from './App';
import { name as appName } from './app.json';

// Android shows the notification itself while the app is in the background, so
// there's nothing to do here. Firebase still expects a handler to be set, and
// it has to be set here, outside the app, because it runs without any screens.
setBackgroundMessageHandler(getMessaging(), async () => {});

AppRegistry.registerComponent(appName, () => App);
