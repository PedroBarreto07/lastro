/**
 * Fila por usuário: operações que leem o saldo/posição e depois gravam (depósito, saque,
 * envio e execução de ordens) rodam uma de cada vez para o mesmo usuário.
 * Sem isso, duas ordens simultâneas poderiam gastar o mesmo saldo (check-then-act).
 * A API roda num único processo; com várias instâncias, troque por um lock no banco.
 */
const queues = new Map<string, Promise<void>>();

export async function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const previous = queues.get(userId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  // a fila nunca rejeita: cada elo só espera o anterior liberar
  const current = previous.then(() => gate);
  queues.set(userId, current);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (queues.get(userId) === current) queues.delete(userId);
  }
}
