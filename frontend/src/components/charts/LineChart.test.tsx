import { fireEvent, render, screen } from '@testing-library/react';
import { LineChart } from './LineChart';

const points = [
  { day: '2026-11-24', value: 1000 },
  { day: '2026-11-25', value: 1100 },
  { day: '2026-11-26', value: 1050 },
  { day: '2026-11-27', value: 1200 },
];

describe('<LineChart /> (scrub acessível)', () => {
  it('é um slider: começa no último ponto e descreve o valor', () => {
    render(<LineChart points={points} label="Evolução" describe={(p) => `${p.day}: ${p.value}`} />);
    const slider = screen.getByRole('slider', { name: 'Evolução' });
    expect(slider).toHaveAttribute('aria-valuemax', '3');
    expect(slider).toHaveAttribute('aria-valuetext', '2026-11-27: 1200');
  });

  it('navega pelos dias com as setas, Home e End', () => {
    const onScrub = vi.fn();
    render(<LineChart points={points} label="Evolução" describe={(p) => p.day} onScrub={onScrub} />);
    const slider = screen.getByRole('slider');
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(onScrub).toHaveBeenLastCalledWith(2);
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onScrub).toHaveBeenLastCalledWith(0);
    expect(slider).toHaveAttribute('aria-valuetext', '2026-11-24');
    fireEvent.keyDown(slider, { key: 'End' });
    expect(onScrub).toHaveBeenLastCalledWith(3);
  });

  it('solta a seleção com Escape', () => {
    const onScrub = vi.fn();
    render(<LineChart points={points} label="Evolução" describe={(p) => p.day} onScrub={onScrub} />);
    const slider = screen.getByRole('slider');
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    fireEvent.keyDown(slider, { key: 'Escape' });
    expect(onScrub).toHaveBeenLastCalledWith(null);
  });
});
