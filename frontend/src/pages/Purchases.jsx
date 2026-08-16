import { useEffect, useMemo, useState } from 'react';
import { apiForm, apiJson, fileUrl } from '../services/api';
import './Purchases.css';

const EMPTY_ITEM = { itemTypeId: '', description: '', quantity: 1, unitPrice: '' };
const EMPTY_FORM = { invoiceNumber: '', supplier: '', purchaseDate: '', items: [{ ...EMPTY_ITEM }] };
const ALLOWED_INVOICE_TYPES = ['application/pdf', 'text/xml', 'application/xml', 'image/jpeg', 'image/png'];

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US');
}

export default function Purchases() {
  const [itemTypes, setItemTypes] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [invoiceFile, setInvoiceFile] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const [historySearch, setHistorySearch] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');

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

  function handleInvoiceFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const isXml = file.name.toLowerCase().endsWith('.xml');
    if (!ALLOWED_INVOICE_TYPES.includes(file.type) && !isXml) {
      setError('The invoice must be a PDF, XML, JPG, or PNG file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('The invoice file must be at most 10MB.');
      return;
    }

    setError('');
    setInvoiceFile(file);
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

    const data = new FormData();
    data.append('InvoiceNumber', form.invoiceNumber);
    if (form.supplier) data.append('Supplier', form.supplier);
    data.append('PurchaseDate', form.purchaseDate);
    data.append(
      'ItemsJson',
      JSON.stringify(
        form.items.map((item) => ({
          itemTypeId: item.itemTypeId || null,
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: item.unitPrice === '' ? null : Number(item.unitPrice),
        })),
      ),
    );
    if (invoiceFile) data.append('InvoiceFile', invoiceFile);

    setSaving(true);
    try {
      await apiForm('/api/purchases', { method: 'POST', formData: data });
      setMessage('Purchase registered successfully.');
      setForm(EMPTY_FORM);
      setInvoiceFile(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const filteredPurchases = useMemo(() => {
    const term = historySearch.trim().toLowerCase();
    const from = historyFrom ? new Date(historyFrom) : null;
    const to = historyTo ? new Date(historyTo) : null;

    return purchases.filter((purchase) => {
      if (term) {
        const haystack = [
          purchase.invoiceNumber,
          purchase.supplier,
          ...purchase.items.flatMap((item) => [item.description, item.itemTypeName]),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      const purchaseDate = new Date(purchase.purchaseDate);
      if (from && purchaseDate < from) return false;
      if (to && purchaseDate > to) return false;

      return true;
    });
  }, [purchases, historySearch, historyFrom, historyTo]);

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

          <label className="purchases-invoice-input">
            Invoice file (PDF, XML, JPG, or PNG, up to 10MB)
            <input type="file" accept=".pdf,.xml,.jpg,.jpeg,.png" onChange={handleInvoiceFile} />
            {invoiceFile && <span className="purchases-invoice-filename">{invoiceFile.name}</span>}
          </label>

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

        <div className="purchases-history-search">
          <input
            type="search"
            placeholder="Search by invoice, supplier, or item..."
            value={historySearch}
            onChange={(event) => setHistorySearch(event.target.value)}
          />
          <label>
            From
            <input type="date" value={historyFrom} onChange={(event) => setHistoryFrom(event.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={historyTo} onChange={(event) => setHistoryTo(event.target.value)} />
          </label>
        </div>

        {!loading && purchases.length === 0 && <p className="purchases-empty">No purchases registered yet.</p>}
        {!loading && purchases.length > 0 && filteredPurchases.length === 0 && (
          <p className="purchases-empty">No purchases match your search.</p>
        )}
        {filteredPurchases.length > 0 && (
          <table className="purchases-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Supplier</th>
                <th>Date</th>
                <th>Products</th>
                <th>Registered by</th>
                <th>Invoice file</th>
              </tr>
            </thead>
            <tbody>
              {filteredPurchases.map((purchase) => (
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
                  <td>
                    {purchase.invoiceFileUrl ? (
                      <a href={fileUrl(purchase.invoiceFileUrl)} target="_blank" rel="noreferrer">
                        View
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
