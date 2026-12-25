import { useEffect, useState } from 'preact/hooks';
import type { ThemeMode } from '../../core/types';

export function useResolvedTheme(theme: ThemeMode): 'light' | 'dark' {
  const getSystem = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';

  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystem);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => setSystemTheme(event.matches ? 'dark' : 'light');
    setSystemTheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return theme === 'system' ? systemTheme : theme;
}
