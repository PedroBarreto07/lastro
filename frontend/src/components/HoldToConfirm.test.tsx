import { act, fireEvent, render, screen } from '@testing-library/react';
import { HoldToConfirm } from './HoldToConfirm';

describe('<HoldToConfirm />', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout'] });
  });
  afterEach(() => vi.useRealTimers());

  it('confirma ao segurar Espaço pelo tempo configurado (alternativa de teclado)', () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm onConfirm={onConfirm} label="Segure para vender" />);
    const button = screen.getByRole('button', { name: /segure para vender/i });
    fireEvent.keyDown(button, { key: ' ' });
    act(() => vi.advanceTimersByTime(1300));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cancela se soltar antes do tempo', () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm onConfirm={onConfirm} label="Segure" />);
    const button = screen.getByTestId('hold-to-confirm');
    fireEvent.keyDown(button, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(500));
    fireEvent.keyUp(button, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(2000));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText(/cancelado/i)).toBeInTheDocument();
  });

  it('funciona com ponteiro (mouse/toque)', () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm onConfirm={onConfirm} label="Segure" durationMs={800} />);
    fireEvent.pointerDown(screen.getByTestId('hold-to-confirm'), { button: 0, pointerId: 1 });
    act(() => vi.advanceTimersByTime(900));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('não reage quando desabilitado', () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm onConfirm={onConfirm} label="Segure" disabled />);
    fireEvent.keyDown(screen.getByTestId('hold-to-confirm'), { key: ' ' });
    act(() => vi.advanceTimersByTime(3000));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
