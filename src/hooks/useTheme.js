import { useEffect, useState } from 'react';

/**
 * Tema persistido em localStorage, com toggle das classes dark/light no <html>.
 * @returns {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
 */
export function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('theme', theme);
  }, [theme]);

  return [theme, setTheme];
}
