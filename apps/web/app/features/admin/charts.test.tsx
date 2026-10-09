import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BarList, ChartTable, niceTicks } from './charts';

describe('niceTicks', () => {
  it('rounds the axis up to 1, 2 or 5 × 10^n steps', () => {
    expect(niceTicks(37)).toEqual([0, 10, 20, 30, 40]);
    expect(niceTicks(1840)).toEqual([0, 500, 1000, 1500, 2000]);
    expect(niceTicks(4)).toEqual([0, 1, 2, 3, 4]);
  });

  it('still draws an axis when there is no data', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});

describe('BarList', () => {
  it('labels every bar with its formatted value', () => {
    render(
      <BarList
        data={[
          { key: 'a', label: 'Ember Margherita', value: 42 },
          { key: 'b', label: 'Smoked Lamb Ribs', value: 0 },
        ]}
        formatValue={(value) => `${value} sold`}
      />,
    );
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0]!).getByText('42 sold')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('0 sold')).toBeInTheDocument();
  });

  it('shows the empty message instead of blank bars', () => {
    render(
      <BarList data={[{ key: 'a', label: 'Soup', value: 0 }]} emptyText="Nothing sold yet." />,
    );
    expect(screen.getByText('Nothing sold yet.')).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });
});

describe('ChartTable', () => {
  it('exposes every value as an accessible table', async () => {
    render(
      <ChartTable
        caption="Revenue by day"
        columns={['Day', 'Revenue']}
        rows={[
          ['Mon', '₹1,200'],
          ['Tue', '₹980'],
        ]}
      />,
    );
    await userEvent.click(screen.getByText('View as table'));
    const table = screen.getByRole('table', { name: 'Revenue by day' });
    expect(within(table).getByRole('rowheader', { name: 'Tue' })).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: '₹980' })).toBeInTheDocument();
  });
});
