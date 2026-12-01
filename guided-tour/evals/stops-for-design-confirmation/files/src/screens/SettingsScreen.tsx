import { useState } from 'react';
import { t } from '../i18n';
import type { Role } from '../routes';

export function SettingsScreen({ role }: { role: Role }) {
  const [shop, setShop] = useState('Fictional Hardware');
  const [threshold, setThreshold] = useState(5);

  if (role !== 'manager') {
    return (
      <>
        <h1>{t('settings.title')}</h1>
        <p className="notice" role="alert">
          {t('settings.refused')}
        </p>
      </>
    );
  }
  return (
    <>
      <h1>{t('settings.title')}</h1>
      <form className="card" onSubmit={(e) => e.preventDefault()}>
        <p>
          <label>
            {t('settings.shopName')} <input value={shop} onChange={(e) => setShop(e.target.value)} />
          </label>
        </p>
        <p>
          <label>
            {t('settings.threshold')} <input type="number" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
          </label>
        </p>
        <div className="toolbar">
          <button className="btn btn-primary" type="submit">
            {t('settings.save')}
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => {
              setShop('Fictional Hardware');
              setThreshold(5);
            }}
          >
            {t('settings.reset')}
          </button>
        </div>
      </form>
    </>
  );
}
