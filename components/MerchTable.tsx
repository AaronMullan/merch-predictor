import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { buildForecast, type ForecastItem, type ShowWithSales } from '@/lib/forecast';

interface MerchTableProps {
  items: ForecastItem[];
  shows: ShowWithSales[];
  today: string;
}

const money = (amount: number) =>
  `$${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const good = 'text-emerald-600 dark:text-emerald-400';
const bad = 'text-red-600 dark:text-red-400';

export function MerchTable({ items, shows, today }: MerchTableProps) {
  const forecast = buildForecast(items, shows, today);

  return (
    <Table>
      <TableHeader className="py-4">
        <TableRow className="bg-black text-white hover:bg-black [&_th]:text-white">
          <TableHead>Item</TableHead>
          {forecast.shows.map(show => (
            <TableHead key={show.date} className="text-center">
              {show.city}
              <div className="text-sm font-normal">
                {show.date}
                <div className="text-xs">Capacity: {show.capacity.toLocaleString()}</div>
                {show.date >= today && <div className={`text-xs ${good}`}>Predicted Sales</div>}
              </div>
            </TableHead>
          ))}
          <TableHead className="text-center">
            Final Stock
            <div className="text-muted-foreground text-xs">After All Sales</div>
          </TableHead>
          <TableHead className="text-center">
            Missed Sales
            <div className="text-muted-foreground text-xs">Potential Revenue Lost</div>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {forecast.rows.map((row, index) => (
          <TableRow
            key={row.item.id}
            className={index % 2 === 0 ? 'bg-gray-50 dark:bg-gray-900' : ''}
          >
            <TableCell className="font-medium">
              {row.item.name}
              <div className="text-muted-foreground text-sm">{money(row.item.price)}</div>
              <div className="text-muted-foreground text-xs">Stock: {row.item.stock}</div>
            </TableCell>
            {row.cells.map(cell => (
              <TableCell
                key={cell.show.date}
                className={`text-center ${cell.upcoming ? (cell.covered ? good : bad) : ''}`}
              >
                {cell.units}
              </TableCell>
            ))}
            <TableCell className={`text-center ${row.finalStock >= 0 ? good : bad}`}>
              {row.finalStock}
            </TableCell>
            <TableCell className={`text-center ${bad}`}>
              {row.missedRevenue > 0 ? money(row.missedRevenue) : '-'}
            </TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-gray-100 font-bold dark:bg-gray-800">
          <TableCell colSpan={forecast.shows.length + 2} className="text-right">
            Predicted Revenue:
          </TableCell>
          <TableCell className={`text-center ${good}`}>
            {money(forecast.predictedRevenue)}
          </TableCell>
        </TableRow>
        <TableRow className="bg-gray-100 font-bold dark:bg-gray-800">
          <TableCell colSpan={forecast.shows.length + 2} className="text-right">
            Total Potential Revenue Lost Due to Lack of Stock:
          </TableCell>
          <TableCell className={`text-center ${bad}`}>{money(forecast.missedRevenue)}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}
