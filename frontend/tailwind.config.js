/** @type {import('tailwindcss').Config} */

// Cada token é uma variável CSS com os canais RGB: as mesmas classes (bg-papel, text-grafite…)
// trocam de cor sozinhas entre o tema claro e o escuro, e o modificador de opacidade continua
// funcionando (bg-tinta/10).
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Tokens Lastro — papel de livro-caixa, tinta de caneta (e a versão noturna)
        papel: token('papel'), // fundo
        folha: token('folha'), // superfícies
        realce: token('realce'), // preenchimento sutil (trilhas, hovers)
        grafite: token('grafite'), // texto principal
        musgo: token('musgo'), // texto secundário
        linha: token('linha'), // bordas
        tinta: token('tinta'), // acento único: ações e foco
        'tinta-forte': token('tinta-forte'), // hover do acento
        sobre: token('sobre'), // texto sobre fundos coloridos (tinta, alta, baixa)
        alta: token('alta'), // ganho
        baixa: token('baixa'), // perda
        aviso: token('aviso'), // leilão / atenção
      },
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.78rem', { lineHeight: '1.15rem' }],
        sm: ['0.875rem', { lineHeight: '1.3rem' }],
        base: ['1rem', { lineHeight: '1.55rem' }],
        lg: ['1.2rem', { lineHeight: '1.7rem' }],
        xl: ['1.44rem', { lineHeight: '1.9rem' }],
        '2xl': ['1.728rem', { lineHeight: '2.1rem' }],
        '3xl': ['2.074rem', { lineHeight: '2.4rem' }],
        '4xl': ['2.986rem', { lineHeight: '3.1rem' }],
        '5xl': ['3.583rem', { lineHeight: '3.7rem' }],
      },
      boxShadow: {
        folha: '0 1px 0 rgb(var(--sombra) / .04), 0 8px 24px -12px rgb(var(--sombra) / .18)',
        sheet: '0 -12px 40px -12px rgb(var(--sombra) / .35)',
        flutuante: '0 18px 50px -20px rgb(var(--sombra) / .45)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        tape: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        pulso: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        tape: 'tape 60s linear infinite',
        pulso: 'pulso 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
