import { useEffect, useState } from 'react';
import { apiJson } from '../services/api';
import './ItemAspects.css';

export default function ItemAspects() {
  const [itemTypes, setItemTypes] = useState([]);
  const [edits, setEdits] = useState({});
  const [newTypeName, setNewTypeName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState('');
  const [typesMessage, setTypesMessage] = useState('');

  function load() {
    apiJson('/api/item-types').then((types) => {
      setItemTypes(types);
      setEdits(
        Object.fromEntries(
          types.map((type) => [type.id, { name: type.name, minimumQuantity: type.minimumQuantity ?? '' }]),
        ),
      );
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

  async function saveType(type) {
    setTypesMessage('');
    const edit = edits[type.id] ?? { name: '', minimumQuantity: '' };
    const name = edit.name.trim();
    if (!name) {
      setTypesMessage('Name cannot be empty.');
      return;
    }

    const minimumQuantity = edit.minimumQuantity === '' ? null : Number(edit.minimumQuantity);

    try {
      await apiJson(`/api/item-types/${type.id}`, {
        method: 'PUT',
        body: { name, minimumQuantity },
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

  function updateEdit(typeId, field, value) {
    setEdits((current) => ({
      ...current,
      [typeId]: { ...current[typeId], [field]: value },
    }));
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
          <h2>Item types</h2>
          {typesMessage && <p className="item-aspects-message">{typesMessage}</p>}
          <table className="item-aspects-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Minimum quantity</th>
                <th>Save</th>
                <th>Delete</th>
              </tr>
            </thead>
            <tbody>
              {itemTypes.map((type) => (
                <tr key={type.id}>
                  <td>
                    <input
                      type="text"
                      maxLength={50}
                      value={edits[type.id]?.name ?? ''}
                      onChange={(event) => updateEdit(type.id, 'name', event.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      value={edits[type.id]?.minimumQuantity ?? ''}
                      onChange={(event) => updateEdit(type.id, 'minimumQuantity', event.target.value)}
                    />
                  </td>
                  <td>
                    <button type="button" onClick={() => saveType(type)}>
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
      </div>
    </div>
  );
}
