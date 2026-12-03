import { withUserLock } from './user-lock';

const tick = () => new Promise((r) => setTimeout(r, 5));

describe('withUserLock', () => {
  it('serializa operações do mesmo usuário', async () => {
    const log: string[] = [];
    await Promise.all([
      withUserLock('u1', async () => {
        log.push('a:start');
        await tick();
        log.push('a:end');
      }),
      withUserLock('u1', async () => {
        log.push('b:start');
        log.push('b:end');
      }),
    ]);
    expect(log).toEqual(['a:start', 'a:end', 'b:start', 'b:end']);
  });

  it('não bloqueia usuários diferentes e libera a fila mesmo após erro', async () => {
    const log: string[] = [];
    const failing = withUserLock('u2', async () => {
      await tick();
      throw new Error('falhou');
    });
    const other = withUserLock('u3', async () => log.push('u3'));
    await expect(failing).rejects.toThrow('falhou');
    await other;
    await withUserLock('u2', async () => log.push('u2 depois do erro'));
    expect(log).toEqual(['u3', 'u2 depois do erro']);
  });
});
