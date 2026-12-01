import { useState } from 'react';
import { t } from '../i18n';

const DATA: Record<string, Array<[string, number]>> = {
  thisMonth: [['Tools', 1240], ['Fixings', 310], ['Decorating', 505]],
  lastMonth: [],
};

export function ReportsScreen({ csv }: { csv: boolean }) {
  const [period, setPeriod] = useState('thisMonth');
  const [stamp, setStamp] = useState(0);
  const rows = DATA[period];

  return (
    <>
      <h1>{t('reports.title')}</h1>
      <div className="toolbar">
        <label>
          {t('reports.period')}{' '}
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="thisMonth">{t('reports.thisMonth')}</option>
            <option value="lastMonth">{t('reports.lastMonth')}</option>
          </select>
        </label>
        <button className="btn" onClick={() => setStamp(stamp + 1)}>
          {t('reports.refresh')}
        </button>
        {csv && <button className="btn">{t('reports.csv')}</button>}
      </div>
      {rows.length === 0 ? (
        <p className="notice">{t('reports.empty')}</p>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>{t('reports.category')}</th>
                <th>{t('reports.value')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([category, value]) => (
                <tr key={category}>
                  <td>{category}</td>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
