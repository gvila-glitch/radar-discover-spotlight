type TeamCheckResult = {
  data: unknown;
  error: { message: string; code?: string } | null;
  status: number;
};

// Retry only failed transport reads, never an access denial or database error.
export async function checkTeamAccess(
  read: () => PromiseLike<TeamCheckResult>,
  wait: (milliseconds: number) => Promise<void> = milliseconds =>
    new Promise(resolve => setTimeout(resolve, milliseconds)),
): Promise<{ allowed: boolean }> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error, status } = await read();
    if (!error) return { allowed: data === true };
    if (status !== 0 || error.code || attempt === 2) {
      throw new Error('No se pudo comprobar el acceso al equipo. Vuelve a intentarlo.');
    }
    await wait(300 * (attempt + 1));
  }
  throw new Error('No se pudo comprobar el acceso al equipo.');
}