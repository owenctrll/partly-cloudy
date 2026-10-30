import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DetailScreen } from '../screens/DetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AddLocationScreen } from '../screens/AddLocationScreen';
import { useTheme } from '../theme/ThemeContext';
import { LocationWeather, SavedLocation, WeatherAlert } from '../types';
import type { ScreenTint } from '../constants/theme';

export type RootStackParamList = {
    Dashboard: undefined;
    // alert/weather: the location's top live alert and weather, passed from
    // the dashboard so the detail screen doesn't refetch them.
    // isCurrentLocation: the phone's location, which isn't saved, so it can't be removed.
    LocationDetail: { location: SavedLocation; alert?: WeatherAlert; weather?: LocationWeather; isCurrentLocation?: boolean };
    // tint: the dashboard's sky tint, so these screens keep the same colors.
    Settings: { tint?: ScreenTint } | undefined;
    AddLocation: { tint?: ScreenTint } | undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
    const { colors } = useTheme();
    return (
        <NavigationContainer>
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