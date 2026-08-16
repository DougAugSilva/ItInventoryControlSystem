import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiForm, apiJson, fileUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AVAILABILITY_STATUS, ITEM_CONDITION, availabilityLabel, conditionLabel } from '../constants/items';
import SquareImage from '../components/SquareImage';
import './Register.css';

const EMPTY_FORM = {
  assetNumber: '',
  itemTypeId: '',
  modelBrand: '',
  additionalInfo: '',
  availabilityStatus: 0,
  condition: 0,
  quantity: 1,
  returnDueDate: '',
  technician: '',
  borrowedBy: '',
  note: '',
};

const EMPTY_PURCHASE_ITEM = { itemTypeId: '', description: '', quantity: 1, unitPrice: '' };
const EMPTY_PURCHASE_FORM = { invoiceNumber: '', supplier: '', purchaseDate: '', items: [{ ...EMPTY_PURCHASE_ITEM }] };
const ALLOWED_INVOICE_TYPES = ['application/pdf', 'text/xml', 'application/xml', 'image/jpeg', 'image/png'];

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('en-US');
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US');
}

export default function Register() {
  const { user } = useAuth();
  const isAdmin = !!user?.isAdmin;
  const [searchParams, setSearchParams] = useSearchParams();
  const itemId = searchParams.get('edit');

  const [itemTypes, setItemTypes] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const [noItemsAvailable, setNoItemsAvailable] = useState(false);

  function loadHistory(id) {
    apiJson(`/api/items/${id}/history`)
      .then(setHistory)
      .catch(() => setHistory([]));
  }

  useEffect(() => {
    apiJson('/api/item-types').then(setItemTypes).catch(() => setItemTypes([]));
  }, []);

  // Regular users can only update existing items, never register new ones — landing here
  // without a specific item picks one for them instead of showing an empty "new item" form.
  useEffect(() => {
    if (isAdmin || itemId) return;

    apiJson('/api/items')
      .then((items) => {
        if (items.length === 0) {
          setNoItemsAvailable(true);
          return;
        }
        const pick = items[Math.floor(Math.random() * items.length)];
        setSearchParams({ edit: pick.id });
      })
      .catch(() => setNoItemsAvailable(true));
  }, [isAdmin, itemId, setSearchParams]);

  useEffect(() => {
    setMessage(null);
    setError('');
    setPhotoFile(null);

    setHistory([]);

    if (!itemId) {
      setForm(EMPTY_FORM);
      setPhotoPreview(null);
      return;
    }

    apiJson(`/api/items/${itemId}`)
      .then((item) => {
        setForm({
          assetNumber: item.assetNumber ?? '',
          itemTypeId: item.itemTypeId,
          modelBrand: item.modelBrand,
          additionalInfo: item.additionalInfo ?? '',
          availabilityStatus: item.availabilityStatus,
          condition: item.condition,
          quantity: 1,
          returnDueDate: item.activeLoan?.returnDueDate?.slice(0, 10) ?? '',
          technician: item.activeLoan?.technician ?? '',
          borrowedBy: item.activeLoan?.borrowedBy ?? '',
          note: '',
        });
        setPhotoPreview(fileUrl(item.photoUrl));
      })
      .catch(() => setError('Could not load the selected item.'));

    loadHistory(itemId);
  }, [itemId]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handlePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setError('The photo must be a JPG or PNG file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('The photo must be at most 10MB.');
      return;
    }

    setError('');
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage(null);

    if (!form.itemTypeId || !form.modelBrand.trim()) {
      setError('Fill in at least the item type and the model/brand.');
      return;
    }
    if (form.availabilityStatus === 1 && (!form.technician.trim() || !form.borrowedBy.trim())) {
      setError('For loaned items, inform the responsible technician and who it was loaned to.');
      return;
    }
    if (!itemId && form.quantity > 1 && form.assetNumber !== '') {
      setError('Asset number cannot be set when registering more than one item at once.');
      return;
    }

    const data = new FormData();
    if (form.assetNumber !== '') data.append('AssetNumber', form.assetNumber);
    data.append('ItemTypeId', form.itemTypeId);
    data.append('ModelBrand', form.modelBrand);
    if (form.additionalInfo) data.append('AdditionalInfo', form.additionalInfo);
    data.append('AvailabilityStatus', form.availabilityStatus);
    data.append('Condition', form.condition);
    if (!itemId) data.append('Quantity', form.quantity);
    if (form.availabilityStatus === 1) {
      if (form.returnDueDate) data.append('ReturnDueDate', form.returnDueDate);
      data.append('Technician', form.technician);
      data.append('BorrowedBy', form.borrowedBy);
    }
    if (photoFile) data.append('Photo', photoFile);
    if (form.note.trim()) data.append('Note', form.note.trim());

    setSaving(true);
    try {
      const saved = itemId
        ? await apiForm(`/api/items/${itemId}`, { method: 'PUT', formData: data })
        : await apiForm('/api/items', { method: 'POST', formData: data });

      setMessage(
        itemId
          ? 'Item updated successfully.'
          : form.quantity > 1
            ? `${form.quantity} items registered successfully.`
            : 'Item registered successfully.',
      );
      setSearchParams(itemId ? { edit: itemId } : {});
      if (!itemId) {
        setForm(EMPTY_FORM);
        setPhotoFile(null);
        setPhotoPreview(null);
      } else {
        setPhotoPreview(fileUrl(saved.photoUrl));
        updateField('note', '');
        loadHistory(itemId);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function newRegistration() {
    setSearchParams({});
  }

  // --- Purchases (admin only) ---

  const [purchases, setPurchases] = useState([]);
  const [purchasesLoading, setPurchasesLoading] = useState(true);
  const [purchaseForm, setPurchaseForm] = useState(EMPTY_PURCHASE_FORM);
  const [invoiceFile, setInvoiceFile] = useState(null);
  const [purchaseError, setPurchaseError] = useState('');
  const [purchaseMessage, setPurchaseMessage] = useState('');
  const [purchaseSaving, setPurchaseSaving] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');

  function loadPurchases() {
    setPurchasesLoading(true);
    apiJson('/api/purchases')
      .then(setPurchases)
      .catch(() => setPurchaseError('Could not load purchases.'))
      .finally(() => setPurchasesLoading(false));
  }

  useEffect(() => {
    if (isAdmin) loadPurchases();
  }, [isAdmin]);

  function updatePurchaseItem(index, field, value) {
    setPurchaseForm((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  }

  function addPurchaseItem() {
    setPurchaseForm((current) => ({ ...current, items: [...current.items, { ...EMPTY_PURCHASE_ITEM }] }));
  }

  function removePurchaseItem(index) {
    setPurchaseForm((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
  }

  function handleInvoiceFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const isXml = file.name.toLowerCase().endsWith('.xml');
    if (!ALLOWED_INVOICE_TYPES.includes(file.type) && !isXml) {
      setPurchaseError('The invoice must be a PDF, XML, JPG, or PNG file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPurchaseError('The invoice file must be at most 10MB.');
      return;
    }

    setPurchaseError('');
    setInvoiceFile(file);
  }

  async function handlePurchaseSubmit(event) {
    event.preventDefault();
    setPurchaseError('');
    setPurchaseMessage('');

    if (!purchaseForm.invoiceNumber.trim() || !purchaseForm.purchaseDate) {
      setPurchaseError('Fill in the invoice number and the purchase date.');
      return;
    }

    if (purchaseForm.items.some((item) => !item.description.trim() || Number(item.quantity) <= 0)) {
      setPurchaseError('Every product needs a description and a quantity greater than zero.');
      return;
    }

    const data = new FormData();
    data.append('InvoiceNumber', purchaseForm.invoiceNumber);
    if (purchaseForm.supplier) data.append('Supplier', purchaseForm.supplier);
    data.append('PurchaseDate', purchaseForm.purchaseDate);
    data.append(
      'ItemsJson',
      JSON.stringify(
        purchaseForm.items.map((item) => ({
          itemTypeId: item.itemTypeId || null,
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: item.unitPrice === '' ? null : Number(item.unitPrice),
        })),
      ),
    );
    if (invoiceFile) data.append('InvoiceFile', invoiceFile);

    setPurchaseSaving(true);
    try {
      await apiForm('/api/purchases', { method: 'POST', formData: data });
      setPurchaseMessage('Purchase registered successfully.');
      setPurchaseForm(EMPTY_PURCHASE_FORM);
      setInvoiceFile(null);
      loadPurchases();
    } catch (err) {
      setPurchaseError(err.message);
    } finally {
      setPurchaseSaving(false);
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
    <div className="register-page page-box">
      <div className="register-item-section">
        <div className="page-box-header">
          <h1>Register or Edit Item</h1>
          {isAdmin && itemId && (
            <button type="button" className="home-new" onClick={newRegistration}>
              + New item
            </button>
          )}
        </div>

        {!isAdmin && noItemsAvailable ? (
          <p className="home-empty page-box-body">
            No items registered yet. Ask an administrator to register the first item.
          </p>
        ) : (
        <form className="home-form page-box-body" onSubmit={handleSubmit}>
          <div className="home-form-photo">
            <SquareImage src={photoPreview} alt={form.modelBrand} size={140} />
            <label className="home-photo-input">
              Choose photo (JPG or PNG, up to 10MB)
              <input type="file" accept="image/jpeg,image/png" onChange={handlePhoto} />
            </label>
          </div>

          <div className="home-form-fields">
            <label>
              Asset number
              <input
                type="text"
                maxLength={50}
                value={form.assetNumber}
                disabled={!itemId && form.quantity > 1}
                onChange={(event) => updateField('assetNumber', event.target.value)}
              />
              {!itemId && form.quantity > 1 && (
                <span className="home-quantity-hint">
                  Asset number is disabled while registering more than one item at once.
                </span>
              )}
            </label>

            {!itemId && (
              <label>
                Quantity
                <input
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  value={form.quantity}
                  onChange={(event) => {
                    const value = Math.max(1, Math.min(1000, Math.round(Number(event.target.value) || 1)));
                    updateField('quantity', value);
                    if (value > 1) updateField('assetNumber', '');
                  }}
                />
                <span className="home-quantity-hint">
                  How many identical items to register with this data (e.g. a batch of the same mouse).
                </span>
              </label>
            )}

            <label>
              Item type
              <select
                value={form.itemTypeId}
                onChange={(event) => updateField('itemTypeId', event.target.value)}
                required
              >
                <option value="">Select...</option>
                {itemTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Model and brand
              <input
                type="text"
                maxLength={100}
                value={form.modelBrand}
                onChange={(event) => updateField('modelBrand', event.target.value)}
                required
              />
            </label>

            <label>
              Additional information
              <textarea
                maxLength={200}
                rows={3}
                value={form.additionalInfo}
                onChange={(event) => updateField('additionalInfo', event.target.value)}
              />
            </label>

            <fieldset>
              <legend>Availability status</legend>
              {AVAILABILITY_STATUS.map((s) => (
                <label key={s.value} className="home-radio">
                  <input
                    type="radio"
                    name="availabilityStatus"
                    checked={form.availabilityStatus === s.value}
                    onChange={() => updateField('availabilityStatus', s.value)}
                  />
                  {s.label}
                </label>
              ))}
            </fieldset>

            {form.availabilityStatus === 1 && (
              <div className="home-loan">
                <label>
                  Due back by
                  <input
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={form.returnDueDate}
                    onChange={(event) => updateField('returnDueDate', event.target.value)}
                  />
                </label>
                <label>
                  Responsible technician
                  <input
                    type="text"
                    value={form.technician}
                    onChange={(event) => updateField('technician', event.target.value)}
                    required
                  />
                </label>
                <label>
                  Loaned to whom
                  <input
                    type="text"
                    value={form.borrowedBy}
                    onChange={(event) => updateField('borrowedBy', event.target.value)}
                    required
                  />
                </label>
              </div>
            )}

            <fieldset>
              <legend>Item condition</legend>
              {ITEM_CONDITION.map((e) => (
                <label key={e.value} className="home-radio">
                  <input
                    type="radio"
                    name="condition"
                    checked={form.condition === e.value}
                    onChange={() => updateField('condition', e.value)}
                  />
                  {e.label}
                </label>
              ))}
            </fieldset>

            <label>
              Note {itemId ? '(recorded in the item history below)' : ''}
              <textarea
                maxLength={500}
                rows={2}
                value={form.note}
                onChange={(event) => updateField('note', event.target.value)}
              />
            </label>

            {error && <p className="home-error">{error}</p>}
            {message && <p className="home-success">{message}</p>}

            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : !isAdmin ? 'Update item' : itemId ? 'Save changes' : 'Register item'}
            </button>
          </div>
        </form>
        )}

        {itemId && (
          <div className="home-history page-box-body">
            <h2>History</h2>
            {history.length === 0 && <p className="home-history-empty">No history recorded yet.</p>}
            {history.length > 0 && (
              <ul className="home-history-list">
                {history.map((entry, index) => (
                  <li key={index}>
                    <div className="home-history-meta">
                      <strong>{formatDateTime(entry.changedAt)}</strong>
                      <span>{entry.changedByName}</span>
                    </div>
                    {entry.newStatus !== null && entry.newStatus !== undefined && (
                      <p>
                        Status:{' '}
                        {entry.previousStatus !== null && entry.previousStatus !== undefined
                          ? `${availabilityLabel(entry.previousStatus)} → ${availabilityLabel(entry.newStatus)}`
                          : `registered as ${availabilityLabel(entry.newStatus)}`}
                      </p>
                    )}
                    {entry.newCondition !== null && entry.newCondition !== undefined && (
                      <p>
                        Condition:{' '}
                        {entry.previousCondition !== null && entry.previousCondition !== undefined
                          ? `${conditionLabel(entry.previousCondition)} → ${conditionLabel(entry.newCondition)}`
                          : `registered as ${conditionLabel(entry.newCondition)}`}
                      </p>
                    )}
                    {entry.note && <p className="home-history-note">"{entry.note}"</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="register-purchases-section page-box-body">
          <h2>Purchases</h2>

          <form className="purchases-form" onSubmit={handlePurchaseSubmit}>
            <h2>Register purchase</h2>

            <div className="purchases-form-row">
              <label>
                Invoice number
                <input
                  type="text"
                  value={purchaseForm.invoiceNumber}
                  onChange={(event) =>
                    setPurchaseForm((current) => ({ ...current, invoiceNumber: event.target.value }))
                  }
                  required
                />
              </label>

              <label>
                Supplier
                <input
                  type="text"
                  value={purchaseForm.supplier}
                  onChange={(event) => setPurchaseForm((current) => ({ ...current, supplier: event.target.value }))}
                />
              </label>

              <label>
                Purchase date
                <input
                  type="date"
                  value={purchaseForm.purchaseDate}
                  onChange={(event) =>
                    setPurchaseForm((current) => ({ ...current, purchaseDate: event.target.value }))
                  }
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
            {purchaseForm.items.map((item, index) => (
              <div className="purchases-item-row" key={index}>
                <select
                  value={item.itemTypeId}
                  onChange={(event) => updatePurchaseItem(index, 'itemTypeId', event.target.value)}
                >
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
                  onChange={(event) => updatePurchaseItem(index, 'description', event.target.value)}
                  required
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(event) => updatePurchaseItem(index, 'quantity', event.target.value)}
                  required
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Unit price"
                  value={item.unitPrice}
                  onChange={(event) => updatePurchaseItem(index, 'unitPrice', event.target.value)}
                />
                <button
                  type="button"
                  className="purchases-remove-item"
                  disabled={purchaseForm.items.length === 1}
                  onClick={() => removePurchaseItem(index)}
                >
                  Remove
                </button>
              </div>
            ))}
            <button type="button" className="purchases-add-item" onClick={addPurchaseItem}>
              + Add product
            </button>

            {purchaseError && <p className="purchases-error">{purchaseError}</p>}
            {purchaseMessage && <p className="purchases-success">{purchaseMessage}</p>}

            <button type="submit" className="purchases-submit" disabled={purchaseSaving}>
              {purchaseSaving ? 'Saving...' : 'Register purchase'}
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

          {!purchasesLoading && purchases.length === 0 && <p className="purchases-empty">No purchases registered yet.</p>}
          {!purchasesLoading && purchases.length > 0 && filteredPurchases.length === 0 && (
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
      )}
    </div>
  );
}
