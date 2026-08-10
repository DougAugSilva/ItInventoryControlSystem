import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiJson } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ITEM_CONDITION } from '../constants/items';
import './Dashboard.css';

export default function Dashboard() {
  const { user } = useAuth();
  const [condition, setCondition] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [itemTypes, setItemTypes] = useState([]);
  const [thresholds, setThresholds] = useState({});
  const [thresholdMessage, setThresholdMessage] = useState('');

  function loadAlerts() {
    apiJson('/api/dashboard/alerts')
      .then(setAlerts)
      .catch(() => setAlerts([]));
  }

  useEffect(() => {
    const params = new URLSearchParams();
    if (condition !== '') params.set('condition', condition);

    setLoading(true);
    apiJson(`/api/dashboard/statistics?${params.toString()}`)
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, [condition]);

  useEffect(() => {
    loadAlerts();
  }, []);

  useEffect(() => {
    if (!user?.isAdmin) return;

    apiJson('/api/item-types').then((types) => {
      setItemTypes(types);
      setThresholds(
        Object.fromEntries(types.map((type) => [type.id, type.minimumQuantity ?? ''])),
      );
    });
  }, [user]);

  async function saveThreshold(typeId) {
    setThresholdMessage('');
    const raw = thresholds[typeId];
    const minimumQuantity = raw === '' ? null : Number(raw);

    try {
      await apiJson(`/api/item-types/${typeId}`, {
        method: 'PUT',
        body: { minimumQuantity },
      });
      setThresholdMessage('Threshold saved.');
      loadAlerts();
    } catch (err) {
      setThresholdMessage(err.message);
    }
  }

  const loanedData = data.filter((d) => d.loanedCount > 0);

  return (
    <div className="dashboard-page page-box">
      <div className="page-box-header">
        <h1>Dashboard</h1>
      </div>

      <div className="page-box-body">
        {alerts.length > 0 && (
          <div className="dashboard-alerts">
            <strong>Low stock:</strong>
            <ul>
              {alerts.map((alert) => (
                <li key={alert.typeName}>
                  {alert.typeName}: {alert.availableCount} available (minimum {alert.minimumQuantity})
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="dashboard-filters">
          <label>
            Item condition
            <select value={condition} onChange={(event) => setCondition(event.target.value)}>
              <option value="">All</option>
              {ITEM_CONDITION.map((e) => (
                <option key={e.value} value={e.value}>
                  {e.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="dashboard-chart">
          <h2>Available vs. loaned, by type</h2>
          {!loading && data.length === 0 && (
            <p className="dashboard-empty">No items found for the selected filters.</p>
          )}

          {data.length > 0 && (
            <ResponsiveContainer width="100%" height={380}>
              <BarChart data={data} margin={{ top: 16, right: 16, bottom: 60, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0d8c4" />
                <XAxis
                  dataKey="typeName"
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                  height={90}
                  tick={{ fontSize: 12, fill: '#2b2b2b' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#2b2b2b' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="availableCount" name="Available" fill="#1e90ff" radius={[4, 4, 0, 0]} />
                <Bar dataKey="loanedCount" name="Loaned" fill="#b10404" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="dashboard-chart">
          <h2>Loaned equipment, by type</h2>
          {!loading && loanedData.length === 0 && (
            <p className="dashboard-empty">No loaned items for the selected filters.</p>
          )}

          {loanedData.length > 0 && (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={loanedData} margin={{ top: 16, right: 16, bottom: 60, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0d8c4" />
                <XAxis
                  dataKey="typeName"
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                  height={90}
                  tick={{ fontSize: 12, fill: '#2b2b2b' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#2b2b2b' }} />
                <Tooltip />
                <Bar dataKey="loanedCount" name="Loaned" fill="#b10404" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {user?.isAdmin && (
          <div className="dashboard-thresholds">
            <h2>Low-stock alert thresholds</h2>
            {thresholdMessage && <p className="dashboard-threshold-message">{thresholdMessage}</p>}
            <table className="dashboard-thresholds-table">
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
                      <button type="button" onClick={() => saveThreshold(type.id)}>
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
