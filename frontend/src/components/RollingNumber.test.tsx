import { render, screen } from '@testing-library/react';
import { RollingNumber } from './RollingNumber';

describe('<RollingNumber />', () => {
  it('expõe o valor completo para leitores de tela e esconde as colunas animadas', () => {
    const { container } = render(<RollingNumber value="R$ 74.411,50" label="Patrimônio: R$ 74.411,50" />);
    expect(screen.getByLabelText('Patrimônio: R$ 74.411,50')).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('renderiza uma coluna rolante por dígito', () => {
    const { container } = render(<RollingNumber value="R$ 1.234,56" />);
    // cada coluna contém os 10 dígitos 0–9
    const columns = container.querySelectorAll('.overflow-hidden');
    expect(columns).toHaveLength(6);
  });

  it('mantém os separadores e o símbolo da moeda', () => {
    const { container } = render(<RollingNumber value="R$ 9,99" />);
    expect(container.textContent).toContain('R$');
    expect(container.textContent).toContain(',');
  });
});
