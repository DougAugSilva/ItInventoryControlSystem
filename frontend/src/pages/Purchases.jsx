import { useEffect, useState } from 'react';
import { apiJson } from '../services/api';
import './Purchases.css';

const EMPTY_ITEM = { itemTypeId: '', description: '', quantity: 1, unitPrice: '' };
const EMPTY_FORM = { invoiceNumber: '', supplier: '', purchaseDate: '', items: [{ ...EMPTY_ITEM }] };

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US');
}

export default function Purchases() {
  const [itemTypes, setItemTypes] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    apiJson('/api/purchases')
      .then(setPurchases)
      .catch(() => setError('Could not load purchases.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    apiJson('/api/item-types').then(setItemTypes).catch(() => setItemTypes([]));
    load();
  }, []);

  function updateItem(index, field, value) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  }

  function addItem() {
    setForm((current) => ({ ...current, items: [...current.items, { ...EMPTY_ITEM }] }));
  }

  function removeItem(index) {
    setForm((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!form.invoiceNumber.trim() || !form.purchaseDate) {
      setError('Fill in the invoice number and the purchase date.');
      return;
    }

    if (form.items.some((item) => !item.description.trim() || Number(item.quantity) <= 0)) {
      setError('Every product needs a description and a quantity greater than zero.');
      return;
    }

    setSaving(true);
    try {
      await apiJson('/api/purchases', {
        method: 'POST',
        body: {
          invoiceNumber: form.invoiceNumber,
          supplier: form.supplier || null,
          purchaseDate: form.purchaseDate,
          items: form.items.map((item) => ({
            itemTypeId: item.itemTypeId || null,
            description: item.description,
            quantity: Number(item.quantity),
            unitPrice: item.unitPrice === '' ? null : Number(item.unitPrice),
          })),
        },
      });
      setMessage('Purchase registered successfully.');
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="purchases-page page-box">
      <div className="page-box-header">
        <h1>Purchases</h1>
      </div>

      <div className="page-box-body">
        <form className="purchases-form" onSubmit={handleSubmit}>
          <h2>Register purchase</h2>

          <div className="purchases-form-row">
            <label>
              Invoice number
              <input
                type="text"
                value={form.invoiceNumber}
                onChange={(event) => setForm((current) => ({ ...current, invoiceNumber: event.target.value }))}
                required
              />
            </label>

            <label>
              Supplier
              <input
                type="text"
                value={form.supplier}
                onChange={(event) => setForm((current) => ({ ...current, supplier: event.target.value }))}
              />
            </label>

            <label>
              Purchase date
              <input
                type="date"
                value={form.purchaseDate}
                onChange={(event) => setForm((current) => ({ ...current, purchaseDate: event.target.value }))}
                required
              />
            </label>
          </div>

          <h3>Products</h3>
          {form.items.map((item, index) => (
            <div className="purchases-item-row" key={index}>
              <select value={item.itemTypeId} onChange={(event) => updateItem(index, 'itemTypeId', event.target.value)}>
                <option value="">(no type)</option>
                {itemTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Description"
                value={item.description}
                onChange={(event) => updateItem(index, 'description', event.target.value)}
                required
              />
              <input
                type="number"
                min={1}
                placeholder="Qty"
                value={item.quantity}
                onChange={(event) => updateItem(index, 'quantity', event.target.value)}
                required
              />
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Unit price"
                value={item.unitPrice}
                onChange={(event) => updateItem(index, 'unitPrice', event.target.value)}
              />
              <button
                type="button"
                className="purchases-remove-item"
                disabled={form.items.length === 1}
                onClick={() => removeItem(index)}
              >
                Remove
              </button>
            </div>
          ))}
          <button type="button" className="purchases-add-item" onClick={addItem}>
            + Add product
          </button>

          {error && <p className="purchases-error">{error}</p>}
          {message && <p className="purchases-success">{message}</p>}

          <button type="submit" className="purchases-submit" disabled={saving}>
            {saving ? 'Saving...' : 'Register purchase'}
          </button>
        </form>

        <h2>Purchase history</h2>
        {!loading && purchases.length === 0 && <p className="purchases-empty">No purchases registered yet.</p>}
        {purchases.length > 0 && (
          <table className="purchases-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Supplier</th>
                <th>Date</th>
                <th>Products</th>
                <th>Registered by</th>
              </tr>
            </thead>
            <tbody>
              {purchases.map((purchase) => (
                <tr key={purchase.id}>
                  <td>{purchase.invoiceNumber}</td>
                  <td>{purchase.supplier || '—'}</td>
                  <td>{formatDate(purchase.purchaseDate)}</td>
                  <td>
                    <ul className="purchases-product-list">
                      {purchase.items.map((item) => (
                        <li key={item.id}>
                          {item.quantity}x {item.description}
                          {item.itemTypeName ? ` (${item.itemTypeName})` : ''}
                          {item.unitPrice != null ? ` — $${item.unitPrice.toFixed(2)}` : ''}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td>{purchase.createdByName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
