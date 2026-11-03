import { deleteUser, getAuth, reauthenticateWithCredential } from '@react-native-firebase/auth';
import { deleteAccount, deleteAccountErrorMessage } from '../src/services/auth';

const user = { email: 'test@example.com' };
const fetchMock = jest.fn();
const reauthenticate = reauthenticateWithCredential as jest.Mock;
const deleteFirebaseUser = deleteUser as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = fetchMock;
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
  (getAuth() as unknown as { currentUser: typeof user | null }).currentUser = user;
});

describe('deleteAccount', () => {
  test('checks the password, then deletes the backend data, then the Firebase account', async () => {
    await deleteAccount('secret');

    expect(reauthenticate).toHaveBeenCalledWith(user, { email: user.email, password: 'secret' });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/users/me'),
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(deleteFirebaseUser).toHaveBeenCalledWith(user);
    const [checked, removedData, removedAccount] = [
      reauthenticate.mock.invocationCallOrder[0],
      fetchMock.mock.invocationCallOrder[0],
      deleteFirebaseUser.mock.invocationCallOrder[0],
    ];
    expect(checked).toBeLessThan(removedData);
    expect(removedData).toBeLessThan(removedAccount);
  });

  test('a wrong password removes nothing', async () => {
    reauthenticate.mockRejectedValueOnce({ code: 'auth/invalid-credential' });

    await expect(deleteAccount('wrong')).rejects.toEqual({ code: 'auth/invalid-credential' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(deleteFirebaseUser).not.toHaveBeenCalled();
  });

  test('keeps the Firebase account when the backend fails, so it can be retried', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });

    await expect(deleteAccount('secret')).rejects.toThrow('500');
    expect(deleteFirebaseUser).not.toHaveBeenCalled();
  });

  test('a retry finishes when the backend data is already gone', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });

    await deleteAccount('secret');
    expect(deleteFirebaseUser).toHaveBeenCalledWith(user);
  });

  test('stops when nobody is signed in', async () => {
    (getAuth() as unknown as { currentUser: null }).currentUser = null;

    await expect(deleteAccount('secret')).rejects.toThrow('No user');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('deleteAccountErrorMessage', () => {
  test.each(['auth/invalid-credential', 'auth/wrong-password'])('%s points at the password', code => {
    expect(deleteAccountErrorMessage({ code })).toBe('That password isn’t right.');
  });

  test('anything unexpected gets the general message, not the raw error', () => {
    const message = deleteAccountErrorMessage(new Error('Could not delete backend user (500).'));
    expect(message).toBe('Couldn’t delete your account. Check your connection and try again.');
  });
});
