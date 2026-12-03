import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { sound } from '../lib/audio';
import { safeStorage } from '../lib/storage';

const KEY = 'lastro.sound';

interface SoundValue {
  enabled: boolean;
  toggle(): void;
}

const SoundContext = createContext<SoundValue | null>(null);

/** Som começa DESLIGADO (é opcional); a escolha fica salva neste navegador. */
export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(() => {
    const on = safeStorage.get('local', KEY) === 'on';
    sound.setEnabled(on);
    return on;
  });

  const toggle = useCallback(() => {
    const next = !enabled;
    sound.setEnabled(next); // chamado dentro do gesto de clique → libera o AudioContext
    safeStorage.set('local', KEY, next ? 'on' : 'off');
    if (next) sound.tick();
    setEnabled(next);
  }, [enabled]);

  const value = useMemo(() => ({ enabled, toggle }), [enabled, toggle]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundValue {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound precisa estar dentro de <SoundProvider>');
  return ctx;
}
