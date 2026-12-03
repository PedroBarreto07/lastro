import { fireEvent, render, screen } from '@testing-library/react';
import { Donut } from './Donut';

const allocation = [
  { sector: 'Financeiro', valueCents: 600_000, weightBps: 6000, targetBps: 4000 },
  { sector: 'Energia', valueCents: 400_000, weightBps: 4000, targetBps: null },
];

describe('<Donut />', () => {
  it('legenda acessível descreve peso e meta de cada setor', () => {
    render(<Donut allocation={allocation} />);
    expect(screen.getByRole('button', { name: 'Financeiro: 60,0% da carteira, meta 40%' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Energia: 40,0% da carteira, sem meta' })).toBeInTheDocument();
  });

  it('focar um item mostra o setor no centro do anel', () => {
    render(<Donut allocation={allocation} />);
    fireEvent.focus(screen.getByRole('button', { name: /Energia/ }));
    expect(screen.getAllByText('Energia').length).toBeGreaterThan(1);
  });
});
