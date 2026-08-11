import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiJson, fileUrl } from '../services/api';
import { AVAILABILITY_STATUS, ITEM_CONDITION, availabilityLabel, conditionLabel } from '../constants/items';
import SquareImage from '../components/SquareImage';
import './Equipment.css';

const AGGREGATIONS = [
  { value: '', label: 'None' },
  { value: 'type', label: 'By type' },
  { value: 'condition', label: 'By condition' },
  { value: 'status', label: 'By status' },
];

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US');
}

export default function Equipment() {
  const navigate = useNavigate();
  const [itemTypes, setItemTypes] = useState([]);
  const [itemTypeId, setItemTypeId] = useState('');
  const [status, setStatus] = useState('');
  const [condition, setCondition] = useState('');
  const [aggregateBy, setAggregateBy] = useState('');

  const [items, setItems] = useState([]);
  const [aggregateRows, setAggregateRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiJson('/api/item-types').then(setItemTypes).catch(() => setItemTypes([]));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (itemTypeId !== '') params.set('itemTypeId', itemTypeId);
    if (status !== '') params.set('status', status);
    if (condition !== '') params.set('condition', condition);

    setLoading(true);
    setError('');

    if (aggregateBy) {
      params.set('groupBy', aggregateBy);
      apiJson(`/api/items/aggregate?${params.toString()}`)
        .then(setAggregateRows)
        .catch(() => setError('Could not load the aggregated equipment.'))
        .finally(() => setLoading(false));
    } else {
      params.set('sort', 'recent');
      apiJson(`/api/items?${params.toString()}`)
        .then(setItems)
        .catch(() => setError('Could not load equipment.'))
        .finally(() => setLoading(false));
    }
  }, [itemTypeId, status, condition, aggregateBy]);

  return (
    <div className="equipment-page page-box">
      <div className="page-box-header">
        <h1>Equipment</h1>
      </div>

      <div className="page-box-body">
        <div className="equipment-filters">
          <label>
            Type
            <select value={itemTypeId} onChange={(event) => setItemTypeId(event.target.value)}>
              <option value="">All</option>
              {itemTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Condition
            <select value={condition} onChange={(event) => setCondition(event.target.value)}>
              <option value="">All</option>
              {ITEM_CONDITION.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All</option>
              {AVAILABILITY_STATUS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Group by
            <select value={aggregateBy} onChange={(event) => setAggregateBy(event.target.value)}>
              {AGGREGATIONS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && <p className="equipment-error">{error}</p>}

        {aggregateBy ? (
          <>
            {!loading && aggregateRows.length === 0 && !error && (
              <p className="equipment-empty">No equipment found for the selected filters.</p>
            )}
            {aggregateRows.length > 0 && (
              <table className="equipment-table">
                <thead>
                  <tr>
                    <th>Group</th>
                    <th>Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {aggregateRows.map((row) => (
                    <tr key={row.groupLabel}>
                      <td>{row.groupLabel}</td>
                      <td>{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        ) : (
          <>
            {!loading && (
              <p className="equipment-total">
                Total: {items.length} item{items.length === 1 ? '' : 's'}
              </p>
            )}
            {!loading && items.length === 0 && !error && (
              <p className="equipment-empty">No equipment found for the selected filters.</p>
            )}
            {items.length > 0 && (
              <table className="equipment-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Status</th>
                    <th>Condition</th>
                    <th>Date</th>
                    <th>Registered by</th>
                    <th>Loan details</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="equipment-item">
                        <button
                          type="button"
                          className="equipment-item-link"
                          onClick={() => navigate(`/register?edit=${item.id}`)}
                          title="Open in Register"
                        >
                          <SquareImage src={fileUrl(item.photoUrl)} alt={item.modelBrand} size={40} />
                          <div>
                            <strong>{item.modelBrand}</strong>
                            <span className="equipment-type">{item.itemTypeName}</span>
                          </div>
                        </button>
                      </td>
                      <td>{availabilityLabel(item.availabilityStatus)}</td>
                      <td>{conditionLabel(item.condition)}</td>
                      <td>{formatDate(item.createdAt)}</td>
                      <td>{item.createdByName}</td>
                      <td>
                        {item.activeLoan ? (
                          <>
                            {item.activeLoan.borrowedBy} (by {item.activeLoan.technician})
                            {item.activeLoan.returnDueDate && (
                              <span className="equipment-due">
                                {' '}
                                — due {formatDate(item.activeLoan.returnDueDate)}
                              </span>
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </div>
  );
}
