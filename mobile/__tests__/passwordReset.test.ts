import { sendPasswordResetEmail } from '@react-native-firebase/auth';
import { sendPasswordReset } from '../src/services/auth';

const mockSend = sendPasswordResetEmail as jest.Mock;

afterEach(() => mockSend.mockReset());

test('sends the reset email to the address given', async () => {
  mockSend.mockResolvedValue(undefined);
  await sendPasswordReset('someone@example.com');
  expect(mockSend).toHaveBeenCalledWith(expect.anything(), 'someone@example.com');
});

test('an address with no account looks the same as one that has one', async () => {
  mockSend.mockRejectedValue({ code: 'auth/user-not-found' });
  await expect(sendPasswordReset('nobody@example.com')).resolves.toBeUndefined();
});

test('other failures reach the screen', async () => {
  mockSend.mockRejectedValue({ code: 'auth/network-request-failed' });
  await expect(sendPasswordReset('someone@example.com')).rejects.toEqual({ code: 'auth/network-request-failed' });
});
