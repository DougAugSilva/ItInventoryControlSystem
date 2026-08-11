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
import { assignColors, OTHER_COLOR } from '../constants/chartColors';
import PieChartCard from '../components/PieChartCard';
import './Dashboard.css';

const MAX_TYPE_SLICES = 7;

export default function Dashboard() {
  const [condition, setCondition] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState([]);

  // Overview pies are always unfiltered — they show the whole inventory's composition,
  // independent of the condition filter that narrows the two bar charts below.
  const [overview, setOverview] = useState([]);
  const [byConditionRows, setByConditionRows] = useState([]);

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

  useEffect(() => {
    apiJson('/api/dashboard/statistics')
      .then(setOverview)
      .catch(() => setOverview([]));
    apiJson('/api/items/aggregate?groupBy=condition')
      .then(setByConditionRows)
      .catch(() => setByConditionRows([]));
  }, []);

  const availableData = data.filter((d) => d.availableCount > 0);
  const notAvailableData = data
    .map((d) => ({ typeName: d.typeName, notAvailableCount: d.loanedCount + d.unavailableCount }))
    .filter((d) => d.notAvailableCount > 0);

  // By type: top N types by total quantity, remainder folded into "Other" — a pie with too
  // many thin slices stops being readable.
  const typeTotals = overview
    .map((d) => ({ label: d.typeName, value: d.availableCount + d.loanedCount + d.unavailableCount }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
  const byType =
    typeTotals.length > MAX_TYPE_SLICES
      ? [
          ...typeTotals.slice(0, MAX_TYPE_SLICES),
          {
            label: 'Other',
            value: typeTotals.slice(MAX_TYPE_SLICES).reduce((sum, d) => sum + d.value, 0),
          },
        ]
      : typeTotals;
  const byTypeColors = assignColors(byType.map((d) => d.label).filter((label) => label !== 'Other'));
  if (byType.some((d) => d.label === 'Other')) {
    byTypeColors.set('Other', OTHER_COLOR);
  }

  const byStatus = [
    { label: 'Available', value: overview.reduce((sum, d) => sum + d.availableCount, 0) },
    { label: 'Loaned', value: overview.reduce((sum, d) => sum + d.loanedCount, 0) },
    { label: 'Unavailable', value: overview.reduce((sum, d) => sum + d.unavailableCount, 0) },
  ].filter((d) => d.value > 0);
  const byStatusColors = assignColors(byStatus.map((d) => d.label));

  const byCondition = byConditionRows.map((row) => ({ label: row.groupLabel, value: row.count }));
  const byConditionColors = assignColors(byCondition.map((d) => d.label));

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

        <div className="dashboard-pies">
          <PieChartCard title="By type" data={byType} colorMap={byTypeColors} />
          <PieChartCard title="By status" data={byStatus} colorMap={byStatusColors} />
          <PieChartCard title="By condition" data={byCondition} colorMap={byConditionColors} />
        </div>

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
