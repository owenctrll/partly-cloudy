// Saved-location calls to the backend (backend/.../LocationController.java).

/**
 * Removes a saved location for the signed-in user. Should throw on failure
 * so the dashboard can keep the card and show an error.
 *
 * TODO(backend): wire to DELETE /api/locations/{locationId} with the
 * Firebase ID token as `Authorization: Bearer <token>` (expects 204). Until
 * then this resolves immediately and the dashboard only removes the card
 * locally — the mock locations come back on the next app launch.
 */
export async function deleteLocation(locationId: string): Promise<void> {
  console.log(`deleteLocation(${locationId}) — not wired to the backend yet`);
}
