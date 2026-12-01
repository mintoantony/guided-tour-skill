import { useEffect, useState } from 'react';
import { getLang, setLang, t, type Lang } from './i18n';
import { currentScreen, SCREENS, type Role, type ScreenId } from './routes';
import { ItemsScreen } from './screens/ItemsScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SettingsScreen } from './screens/SettingsScreen';

function initial(key: string, param: string, fallback: string): string {
  const fromUrl = new URLSearchParams(window.location.search).get(param);
  try {
    if (fromUrl !== null) window.localStorage.setItem(key, fromUrl);
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fromUrl ?? fallback;
  }
}

export function App() {
  const [role, setRole] = useState<Role>(() => (initial('role', 'role', 'viewer') === 'manager' ? 'manager' : 'viewer'));
  const [flags] = useState(() => initial('flags', 'flags', '').split(',').filter(Boolean));
  const [screen, setScreen] = useState<ScreenId>(() => currentScreen(window.location.hash));
  const [language, setLanguage] = useState<Lang>(getLang());

  useEffect(() => {
    const onHash = () => setScreen(currentScreen(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const chooseRole = (next: Role) => {
    setRole(next);
    try {
      window.localStorage.setItem('role', next);
    } catch {
      /* not remembered */
    }
  };
  const chooseLanguage = (next: Lang) => {
    setLang(next);
    setLanguage(next);
  };

  return (
    <div key={language}>
      <header className="topbar">
        <span className="brand">{t('app.name')}</span>
        <label>
          {t('app.role')}{' '}
          <select value={role} onChange={(e) => chooseRole(e.target.value as Role)}>
            <option value="viewer">{t('app.viewer')}</option>
            <option value="manager">{t('app.manager')}</option>
          </select>
        </label>
        <label>
          {t('app.language')}{' '}
          <select value={language} onChange={(e) => chooseLanguage(e.target.value as Lang)}>
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
      </header>
      <nav className="nav" aria-label="Main">
        {SCREENS.map((id) => (
          <a key={id} href={`#/${id}`} aria-current={id === screen ? 'page' : undefined}>
            {t(`nav.${id}`)}
          </a>
        ))}
      </nav>
      <main>
        {screen === 'items' && <ItemsScreen role={role} />}
        {screen === 'reports' && <ReportsScreen csv={flags.includes('csv')} />}
        {screen === 'settings' && <SettingsScreen role={role} />}
      </main>
    </div>
  );
}
