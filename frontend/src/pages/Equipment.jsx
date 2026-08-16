import { Fragment, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiJson, apiJsonPaged, fileUrl } from '../services/api';
import { AVAILABILITY_STATUS, ITEM_CONDITION, availabilityLabel, conditionLabel } from '../constants/items';
import SquareImage from '../components/SquareImage';
import './Equipment.css';

const AGGREGATIONS = [
  { value: '', label: 'None' },
  { value: 'type', label: 'By type' },
  { value: 'condition', label: 'By condition' },
  { value: 'status', label: 'By status' },
];

const PAGE_SIZE = 10;

const COLUMNS = [
  { key: 'item', label: 'Item', defaultDir: 'asc' },
  { key: 'status', label: 'Status', defaultDir: 'asc' },
  { key: 'condition', label: 'Condition', defaultDir: 'asc' },
  { key: 'date', label: 'Date', defaultDir: 'desc' },
  { key: 'registeredBy', label: 'Registered by', defaultDir: 'asc' },
];

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US');
}

// Matches an item to the aggregate row it belongs to — must mirror how the backend
// labels each group in ItemsController.Aggregate (type name / condition / status).
function groupLabelFor(item, aggregateBy) {
  if (aggregateBy === 'condition') return conditionLabel(item.condition);
  if (aggregateBy === 'status') return availabilityLabel(item.availabilityStatus);
  return item.itemTypeName;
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
  const [expandedGroups, setExpandedGroups] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    apiJson('/api/item-types').then(setItemTypes).catch(() => setItemTypes([]));
  }, []);

  const buildFilterParams = useCallback(() => {
    const params = new URLSearchParams();
    if (itemTypeId !== '') params.set('itemTypeId', itemTypeId);
    if (status !== '') params.set('status', status);
    if (condition !== '') params.set('condition', condition);
    return params;
  }, [itemTypeId, status, condition]);

  useEffect(() => {
    setLoading(true);
    setError('');
    setExpandedGroups(new Set());

    if (aggregateBy) {
      const aggregateParams = buildFilterParams();
      aggregateParams.set('groupBy', aggregateBy);

      const itemParams = buildFilterParams();
      itemParams.set('sort', 'recent');

      Promise.all([
        apiJson(`/api/items/aggregate?${aggregateParams.toString()}`),
        apiJson(`/api/items?${itemParams.toString()}`),
      ])
        .then(([rows, fullItems]) => {
          setAggregateRows(rows);
          setItems(fullItems);
        })
        .catch(() => setError('Could not load the aggregated equipment.'))
        .finally(() => setLoading(false));
    } else {
      const params = buildFilterParams();
      params.set('sortBy', sortBy);
      params.set('sortDir', sortDir);
      params.set('skip', '0');
      params.set('take', String(PAGE_SIZE));

      apiJsonPaged(`/api/items?${params.toString()}`)
        .then(({ data, totalCount: total }) => {
          setItems(data);
          setTotalCount(total);
        })
        .catch(() => setError('Could not load equipment.'))
        .finally(() => setLoading(false));
    }
  }, [buildFilterParams, aggregateBy, sortBy, sortDir]);

  function loadMore() {
    const params = buildFilterParams();
    params.set('sortBy', sortBy);
    params.set('sortDir', sortDir);
    params.set('skip', String(items.length));
    params.set('take', String(PAGE_SIZE));

    setLoadingMore(true);
    apiJsonPaged(`/api/items?${params.toString()}`)
      .then(({ data, totalCount: total }) => {
        setItems((current) => [...current, ...data]);
        setTotalCount(total);
      })
      .catch(() => setError('Could not load more equipment.'))
      .finally(() => setLoadingMore(false));
  }

  function handleSort(column) {
    if (sortBy === column) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir(COLUMNS.find((c) => c.key === column)?.defaultDir ?? 'asc');
    }
  }

  function toggleGroup(groupLabel) {
    setExpandedGroups((current) => {
      const next = new Set(current);
      if (next.has(groupLabel)) {
        next.delete(groupLabel);
      } else {
        next.add(groupLabel);
      }
      return next;
    });
  }

  function renderItemRow(item, { indented = false } = {}) {
    return (
      <tr key={item.id} className={indented ? 'equipment-subrow' : undefined}>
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
                <span className="equipment-due"> — due {formatDate(item.activeLoan.returnDueDate)}</span>
              )}
            </>
          ) : (
            '—'
          )}
        </td>
      </tr>
    );
  }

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
                  {aggregateRows.map((row) => {
                    const expanded = expandedGroups.has(row.groupLabel);
                    const groupItems = items.filter((item) => groupLabelFor(item, aggregateBy) === row.groupLabel);

                    return (
                      <Fragment key={row.groupLabel}>
                        <tr>
                          <td>
                            <button
                              type="button"
                              className="equipment-group-toggle"
                              onClick={() => toggleGroup(row.groupLabel)}
                              aria-expanded={expanded}
                            >
                              <span className={`equipment-chevron${expanded ? ' expanded' : ''}`}>▸</span>
                              {row.groupLabel}
                            </button>
                          </td>
                          <td>{row.count}</td>
                        </tr>
                        {expanded && groupItems.length > 0 && (
                          <tr className="equipment-subrow-container">
                            <td colSpan={2}>
                              <table className="equipment-table equipment-subtable">
                                <tbody>
                                  {groupItems.map((item) => renderItemRow(item, { indented: true }))}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        ) : (
          <>
            {!loading && (
              <p className="equipment-total">
                Showing {items.length} of {totalCount} item{totalCount === 1 ? '' : 's'}
              </p>
            )}
            {!loading && items.length === 0 && !error && (
              <p className="equipment-empty">No equipment found for the selected filters.</p>
            )}
            {items.length > 0 && (
              <table className="equipment-table">
                <thead>
                  <tr>
                    {COLUMNS.map((column) => (
                      <th key={column.key}>
                        <button type="button" className="equipment-sort-button" onClick={() => handleSort(column.key)}>
                          {column.label}
                          {sortBy === column.key && (
                            <span className="equipment-sort-arrow">{sortDir === 'asc' ? '▲' : '▼'}</span>
                          )}
                        </button>
                      </th>
                    ))}
                    <th>Loan details</th>
                  </tr>
                </thead>
                <tbody>{items.map((item) => renderItemRow(item))}</tbody>
              </table>
            )}
            {!loading && items.length < totalCount && (
              <button type="button" className="equipment-load-more" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? 'Loading...' : 'Load more items'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
