import { Alert } from 'react-native';
import { deleteLocation } from '../services/locations';
import type { SavedLocation } from '../types';

// Shared by the dashboard card and the detail screen. Asks first, then calls
// the backend; onDeleted only runs once deleteLocation resolves, so a failed
// delete leaves the location in place.
export function confirmDeleteLocation(location: SavedLocation, onDeleted: () => void) {
  const name = `${location.city}, ${location.state}`;
  Alert.alert(`Remove ${name}?`, 'You’ll stop getting weather and alerts for this location.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Remove',
      style: 'destructive',
      onPress: async () => {
        try {
          await deleteLocation(location.id);
          onDeleted();
        } catch (e) {
          console.warn(`Couldn't delete location ${location.id}`, e);
          Alert.alert('Couldn’t remove location', `${name} wasn’t removed. Please try again.`);
        }
      },
    },
  ]);
}
