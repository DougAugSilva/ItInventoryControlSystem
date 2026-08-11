import { Cell, Pie, PieChart, Tooltip } from 'recharts';
import './PieChartCard.css';

// A pie chart paired with its own legend to the left (colored square + label + count),
// per the site's "each chart carries its own legend" pattern for part-to-whole breakdowns.
export default function PieChartCard({ title, data, colorMap }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="pie-chart-card">
      <h3>{title}</h3>
      <div className="pie-chart-card-body">
        <ul className="pie-chart-legend">
          {data.map((d) => (
            <li key={d.label}>
              <span className="pie-chart-swatch" style={{ background: colorMap.get(d.label) }} />
              <span className="pie-chart-legend-label">{d.label}</span>
              <span className="pie-chart-legend-count">{d.value}</span>
            </li>
          ))}
        </ul>

        {total > 0 ? (
          <PieChart width={150} height={150}>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              outerRadius={65}
              stroke="var(--color-bg-card, #fff)"
              strokeWidth={2}
            >
              {data.map((d) => (
                <Cell key={d.label} fill={colorMap.get(d.label)} />
              ))}
            </Pie>
            <Tooltip formatter={(value, name) => [value, name]} />
          </PieChart>
        ) : (
          <p className="pie-chart-empty">No data</p>
        )}
      </div>
    </div>
  );
}
