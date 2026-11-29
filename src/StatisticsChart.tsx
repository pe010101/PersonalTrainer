import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type ActivityTotal = { activity: string; minutes: number; sessions: number };

/** Bar chart of training minutes per activity (Recharts). */
export function StatisticsChart({ totals }: { totals: ActivityTotal[] }) {
  return (
    <div className="activity-chart" style={{ height: 380 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={totals} margin={{ top: 24, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="activity" />
          <YAxis label={{ value: 'Duration (min)', angle: -90, position: 'insideLeft' }} />
          <Tooltip formatter={(value) => [`${value} min`, 'Duration']} />
          <Bar dataKey="minutes" fill="#214b41" radius={[5, 5, 0, 0]}>
            <LabelList dataKey="minutes" position="top" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
