import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiJson } from '../services/api';
import { ITEM_CONDITION } from '../constants/items';
import './Dashboard.css';

export default function Dashboard() {
  const [condition, setCondition] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState([]);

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
    apiJson('/api/dashboard/alerts')
      .then(setAlerts)
      .catch(() => setAlerts([]));
  }, []);

  const availableData = data.filter((d) => d.availableCount > 0);
  const notAvailableData = data
    .map((d) => ({ typeName: d.typeName, notAvailableCount: d.loanedCount + d.unavailableCount }))
    .filter((d) => d.notAvailableCount > 0);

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
          <h2>Available in stock, by type</h2>
          {!loading && availableData.length === 0 && (
            <p className="dashboard-empty">No available items found for the selected filters.</p>
          )}

          {availableData.length > 0 && (
            <ResponsiveContainer width="100%" height={380}>
              <BarChart data={availableData} margin={{ top: 16, right: 16, bottom: 60, left: 0 }}>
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
                <Bar dataKey="availableCount" name="Available" fill="#1e90ff" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="dashboard-chart">
          <h2>Not available (loaned or unavailable), by type</h2>
          {!loading && notAvailableData.length === 0 && (
            <p className="dashboard-empty">No loaned or unavailable items for the selected filters.</p>
          )}

          {notAvailableData.length > 0 && (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={notAvailableData} margin={{ top: 16, right: 16, bottom: 60, left: 0 }}>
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
                <Bar dataKey="notAvailableCount" name="Not available" fill="#b10404" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
