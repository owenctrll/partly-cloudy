import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DetailScreen } from '../screens/DetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AddLocationScreen } from '../screens/AddLocationScreen';
import { useTheme } from '../theme/ThemeContext';
import { LocationWeather, SavedLocation, WeatherAlert } from '../types';

export type RootStackParamList = {
    // removedLocationId: set by the detail screen after deleting a location,
    // so the dashboard drops that card. addedLocation: set by the search
    // screen after saving one, so the dashboard shows it.
    Dashboard: { removedLocationId?: string; addedLocation?: SavedLocation } | undefined;
    // alert/weather: the location's top live alert and weather, passed from
    // the dashboard so the detail screen doesn't refetch them.
    LocationDetail: { location: SavedLocation; alert?: WeatherAlert; weather?: LocationWeather };
    Settings: undefined;
    // savedCities: what's already on the dashboard, so those results show
    // as added instead of saving a duplicate.
    AddLocation: { savedCities: { city: string; state: string }[] };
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