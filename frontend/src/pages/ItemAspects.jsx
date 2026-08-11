import { useEffect, useState } from 'react';
import { apiJson } from '../services/api';
import './ItemAspects.css';

export default function ItemAspects() {
  const [itemTypes, setItemTypes] = useState([]);
  const [names, setNames] = useState({});
  const [thresholds, setThresholds] = useState({});
  const [newTypeName, setNewTypeName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState('');
  const [typesMessage, setTypesMessage] = useState('');
  const [thresholdMessage, setThresholdMessage] = useState('');

  function load() {
    apiJson('/api/item-types').then((types) => {
      setItemTypes(types);
      setNames(Object.fromEntries(types.map((type) => [type.id, type.name])));
      setThresholds(Object.fromEntries(types.map((type) => [type.id, type.minimumQuantity ?? ''])));
    });
  }

  useEffect(load, []);

  async function createType(event) {
    event.preventDefault();
    setCreateMessage('');

    if (!newTypeName.trim()) {
      setCreateMessage('Name cannot be empty.');
      return;
    }

    setCreating(true);
    try {
      await apiJson('/api/item-types', { method: 'POST', body: { name: newTypeName.trim() } });
      setCreateMessage('Type created.');
      setNewTypeName('');
      load();
    } catch (err) {
      setCreateMessage(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function saveName(type) {
    setTypesMessage('');
    const newName = (names[type.id] ?? '').trim();
    if (!newName) {
      setTypesMessage('Name cannot be empty.');
      return;
    }

    try {
      await apiJson(`/api/item-types/${type.id}`, {
        method: 'PUT',
        body: { name: newName, minimumQuantity: type.minimumQuantity },
      });
      setTypesMessage('Type updated.');
      load();
    } catch (err) {
      setTypesMessage(err.message);
    }
  }

  async function deleteType(type) {
    if (!window.confirm(`Delete item type "${type.name}"? This cannot be undone.`)) {
      return;
    }

    setTypesMessage('');
    try {
      await apiJson(`/api/item-types/${type.id}`, { method: 'DELETE' });
      setTypesMessage('Type deleted.');
      load();
    } catch (err) {
      setTypesMessage(err.message);
    }
  }

  async function saveThreshold(type) {
    setThresholdMessage('');
    const raw = thresholds[type.id];
    const minimumQuantity = raw === '' ? null : Number(raw);

    try {
      await apiJson(`/api/item-types/${type.id}`, {
        method: 'PUT',
        body: { name: type.name, minimumQuantity },
      });
      setThresholdMessage('Threshold saved.');
      load();
    } catch (err) {
      setThresholdMessage(err.message);
    }
  }

  return (
    <div className="item-aspects-page page-box">
      <div className="page-box-header">
        <h1>Item Aspects</h1>
      </div>

      <div className="page-box-body">
        <section className="item-aspects-section">
          <h2>Creating item types</h2>
          {createMessage && <p className="item-aspects-message">{createMessage}</p>}
          <form className="item-aspects-create-form" onSubmit={createType}>
            <input
              type="text"
              maxLength={50}
              placeholder="New type name"
              value={newTypeName}
              onChange={(event) => setNewTypeName(event.target.value)}
            />
            <button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create'}
            </button>
          </form>
        </section>

        <section className="item-aspects-section">
          <h2>Editing item types</h2>
          {typesMessage && <p className="item-aspects-message">{typesMessage}</p>}
          <table className="item-aspects-table">
            <thead>
              <tr>
                <th>Name</th>
                <th></th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {itemTypes.map((type) => (
                <tr key={type.id}>
                  <td>
                    <input
                      type="text"
                      maxLength={50}
                      value={names[type.id] ?? ''}
                      onChange={(event) =>
                        setNames((current) => ({ ...current, [type.id]: event.target.value }))
                      }
                    />
                  </td>
                  <td>
                    <button type="button" onClick={() => saveName(type)}>
                      Save
                    </button>
                  </td>
                  <td>
                    <button type="button" className="item-aspects-delete" onClick={() => deleteType(type)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="item-aspects-section">
          <h2>Low-stock alert thresholds</h2>
          {thresholdMessage && <p className="item-aspects-message">{thresholdMessage}</p>}
          <table className="item-aspects-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Minimum quantity</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {itemTypes.map((type) => (
                <tr key={type.id}>
                  <td>{type.name}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      value={thresholds[type.id] ?? ''}
                      onChange={(event) =>
                        setThresholds((current) => ({ ...current, [type.id]: event.target.value }))
                      }
                    />
                  </td>
                  <td>
                    <button type="button" onClick={() => saveThreshold(type)}>
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
