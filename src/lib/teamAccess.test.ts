import { expect, it, vi } from 'vitest';
import { checkTeamAccess } from './teamAccess';

const networkFailure = { data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 };

it('recovers a transient connection failure with a fresh authorized read', async () => {
  const read = vi.fn().mockResolvedValueOnce(networkFailure)
    .mockResolvedValueOnce({ data: true, error: null, status: 200 });
  const wait = vi.fn().mockResolvedValue(undefined);
  await expect(checkTeamAccess(read, wait)).resolves.toEqual({ allowed: true });
  expect(read).toHaveBeenCalledTimes(2);
  expect(wait).toHaveBeenCalledWith(300);
});

it('never grants access or retries when the database denies membership', async () => {
  const read = vi.fn().mockResolvedValue({ data: false, error: null, status: 200 });
  await expect(checkTeamAccess(read)).resolves.toEqual({ allowed: false });
  expect(read).toHaveBeenCalledTimes(1);
});

it.each([401, 403, 500])('does not retry HTTP error %i or treat it as authorization', async status => {
  const read = vi.fn().mockResolvedValue({ data: null, error: { message: 'Request failed' }, status });
  await expect(checkTeamAccess(read)).rejects.toThrow('No se pudo comprobar');
  expect(read).toHaveBeenCalledTimes(1);
});

it('stops after three transport failures and stays closed', async () => {
  const read = vi.fn().mockResolvedValue(networkFailure);
  const wait = vi.fn().mockResolvedValue(undefined);
  await expect(checkTeamAccess(read, wait)).rejects.toThrow('No se pudo comprobar');
  expect(read).toHaveBeenCalledTimes(3);
  expect(wait.mock.calls).toEqual([[300], [600]]);
});

it('requires explicit true even after a successful request', async () => {
  await expect(checkTeamAccess(() => Promise.resolve({ data: null, error: null, status: 200 })))
    .resolves.toEqual({ allowed: false });
});