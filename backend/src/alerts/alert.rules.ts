/** Regra pura de disparo de alerta. */
export type AlertDirection = 'ABOVE' | 'BELOW';

export function shouldTrigger(direction: AlertDirection, targetCents: number, priceCents: number): boolean {
  return direction === 'ABOVE' ? priceCents >= targetCents : priceCents <= targetCents;
}

/** Um alerta recém-criado não pode já nascer disparado. */
export function isValidNewAlert(direction: AlertDirection, targetCents: number, currentCents: number): boolean {
  return direction === 'ABOVE' ? targetCents > currentCents : targetCents < currentCents;
}
