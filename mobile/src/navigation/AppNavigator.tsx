import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DetailScreen } from '../screens/DetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useTheme } from '../theme/ThemeContext';
import { LocationWeather, SavedLocation, WeatherAlert } from '../types';

export type RootStackParamList = {
    // removedLocationId: set by the detail screen after deleting a location,
    // so the dashboard drops that card.
    Dashboard: { removedLocationId?: string } | undefined;
    // alert/weather: the location's top live alert and weather, passed from
    // the dashboard so the detail screen doesn't refetch them.
    LocationDetail: { location: SavedLocation; alert?: WeatherAlert; weather?: LocationWeather };
    Settings: undefined;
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
            </Stack.Navigator>
        </NavigationContainer>
    );
}