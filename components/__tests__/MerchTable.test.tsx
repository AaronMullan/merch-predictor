import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { MerchTable } from '../MerchTable';
import type { ForecastItem, ShowWithSales } from '@/lib/forecast';

const items: ForecastItem[] = [
  { id: 'v1', name: 'Tour Poster', price: 15, stock: 40 },
  { id: 'v2', name: 'T-shirt (Small)', price: 25, stock: 5 },
];

const shows: ShowWithSales[] = [
  { city: 'Boston', date: '2026-09-12', capacity: 700, sales: { v1: 70, v2: 14 } },
  { city: 'Houston', date: '2026-12-12', capacity: 600 },
];

const today = '2026-12-03';

describe('MerchTable', () => {
  it('renders a column per show plus the totals columns', () => {
    render(<MerchTable items={items} shows={shows} today={today} />);

    expect(screen.getByText('Item')).toBeInTheDocument();
    expect(screen.getByText('Final Stock')).toBeInTheDocument();
    expect(screen.getByText('Missed Sales')).toBeInTheDocument();
    expect(screen.getByText('Boston')).toBeInTheDocument();
    expect(screen.getByText('Houston')).toBeInTheDocument();
    // Only the upcoming show is labelled as a prediction.
    expect(screen.getAllByText('Predicted Sales')).toHaveLength(1);
  });

  it('renders each item with its price and stock', () => {
    render(<MerchTable items={items} shows={shows} today={today} />);

    const poster = screen.getByText('Tour Poster').closest('td');
    expect(poster).toHaveTextContent('$15');
    expect(poster).toHaveTextContent('Stock: 40');
  });

  it('shows recorded sales for past shows and predictions for upcoming ones', () => {
    render(<MerchTable items={items} shows={shows} today={today} />);

    const shirtRow = screen.getByText('T-shirt (Small)').closest('tr')!;
    const cells = shirtRow.querySelectorAll('td');
    // 14 sold in Boston; 14/700 x 600 = 12 predicted in Houston with only 5 in stock.
    expect(cells[1]).toHaveTextContent('14');
    expect(cells[2]).toHaveTextContent('12');
    expect(cells[2]).toHaveClass('text-red-600');
    expect(cells[3]).toHaveTextContent('-7');
    expect(cells[4]).toHaveTextContent('$175');
  });
});
