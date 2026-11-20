import React, { useState } from 'react';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DetailScreen } from '../screens/DetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AddLocationScreen } from '../screens/AddLocationScreen';
import { usePushNotifications } from '../notifications/usePushNotifications';
import { useTheme } from '../theme/ThemeContext';
import { LocationWeather, SavedLocation, WeatherAlert } from '../types';
import type { ScreenTint } from '../constants/theme';

export type RootStackParamList = {
    Dashboard: undefined;
    // alert/weather: the location's top live alert and weather, passed from
    // the dashboard so the detail screen doesn't refetch them.
    // isCurrentLocation: the phone's location, which isn't saved, so it can't be removed.
    // endedAlert: a tapped notification's alert that is no longer active
    // (it arrived late), so the screen can say it ended.
    LocationDetail: {
        location: SavedLocation;
        alert?: WeatherAlert;
        weather?: LocationWeather;
        isCurrentLocation?: boolean;
        endedAlert?: { event?: string; ends?: string };
    };
    // tint: the dashboard's sky tint, so these screens keep the same colors.
    Settings: { tint?: ScreenTint } | undefined;
    AddLocation: { tint?: ScreenTint } | undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
    const { colors } = useTheme();
    const navigationRef = useNavigationContainerRef<RootStackParamList>();
    const [navigationReady, setNavigationReady] = useState(false);
    usePushNotifications(navigationRef, navigationReady);
    return (
        <NavigationContainer ref={navigationRef} onReady={() => setNavigationReady(true)}>
            {/* Screens draw their own title + back button (approved
                designs), so the native header is hidden. */}
            <Stack.Navigator
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                }}
            >
                <Stack.Screen name="Dashboard" component={DashboardScreen} />
                <Stack.Screen name="LocationDetail" component={DetailScreen} />
                <Stack.Screen name="Settings" component={SettingsScreen} />
                <Stack.Screen name="AddLocation" component={AddLocationScreen} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}
