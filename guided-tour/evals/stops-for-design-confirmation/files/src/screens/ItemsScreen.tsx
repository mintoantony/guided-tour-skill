import { useRef, useState } from 'react';
import { t } from '../i18n';
import type { Role } from '../routes';

interface Item {
  id: number;
  name: string;
  category: string;
  stock: number;
}

const SEED: Item[] = [
  { id: 1, name: 'Claw hammer', category: 'Tools', stock: 14 },
  { id: 2, name: 'Wood screws 4x40 (box)', category: 'Fixings', stock: 3 },
  { id: 3, name: 'Masking tape', category: 'Decorating', stock: 41 },
];

export function ItemsScreen({ role }: { role: Role }) {
  const [items, setItems] = useState(SEED);
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const canWrite = role === 'manager';
  const shown = items.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()));

  const add = () => {
    if (name.trim() !== '') setItems([...items, { id: Date.now(), name: name.trim(), category: 'Tools', stock: 0 }]);
    setName('');
    dialog.current?.close();
  };

  return (
    <>
      <h1>{t('items.title')}</h1>
      <div className="toolbar">
        <input type="search" aria-label={t('items.search')} placeholder={t('items.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
        {canWrite && (
          <button className="btn btn-primary" onClick={() => dialog.current?.showModal()}>
            {t('items.add')}
          </button>
        )}
        <button className="btn" onClick={() => window.print()}>
          {t('items.export')}
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="notice">{t('items.empty')}</p>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>{t('items.name')}</th>
                <th>{t('items.category')}</th>
                <th>{t('items.stock')}</th>
                {canWrite && <th>{t('items.actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.category}</td>
                  <td>{item.stock}</td>
                  {canWrite && (
                    <td>
                      <button className="btn" onClick={() => setItems(items.map((i) => (i.id === item.id ? { ...i, stock: i.stock + 1 } : i)))}>
                        {t('items.edit')}
                      </button>{' '}
                      <button className="btn btn-danger" onClick={() => setItems(items.filter((i) => i.id !== item.id))}>
                        {t('items.archive')}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <dialog ref={dialog} aria-labelledby="add-item-title">
        <h2 id="add-item-title">{t('items.dialogTitle')}</h2>
        <input aria-label={t('items.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="toolbar">
          <button className="btn btn-primary" onClick={add}>
            {t('items.save')}
          </button>
          <button className="btn" onClick={() => dialog.current?.close()}>
            {t('items.cancel')}
          </button>
        </div>
      </dialog>
    </>
  );
}
