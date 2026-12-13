import { memo } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const DemandTrendChart = memo(function DemandTrendChart({
  data = [],
  dataKey = 'postings',
  xKey = 'label',
  unitSuffix = '',
  height = 168,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-body-sm text-light-on-surface-variant">
        No trend data available yet.
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 4 }}>
          <CartesianGrid stroke="#E8E9F0" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fill: '#777B91', fontSize: 11, fontFamily: 'Inter, sans-serif' }}
            axisLine={{ stroke: '#E8E9F0' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#777B91', fontSize: 11, fontFamily: 'Inter, sans-serif' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            unit={unitSuffix}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E8E9F0',
              borderRadius: '10px',
              fontSize: '12px',
              color: '#17182B',
            }}
            formatter={(val) => [`${val}${unitSuffix}`, 'Value']}
          />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke="#5146D8"
            strokeWidth={2.25}
            dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#5146D8', strokeWidth: 2 }}
            activeDot={{ r: 5, fill: '#5146D8', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
})

export default DemandTrendChart
