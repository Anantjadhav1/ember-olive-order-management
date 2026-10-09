import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { pageWindow } from './pagination';
import { QuantityStepper } from './quantity-stepper';

function Stepper({ initial = 1, max = 3 }: { initial?: number; max?: number }) {
  const [value, setValue] = useState(initial);
  return <QuantityStepper value={value} onChange={setValue} max={max} label="pizza" />;
}

describe('QuantityStepper', () => {
  it('increments, decrements and respects its bounds', async () => {
    const user = userEvent.setup();
    render(<Stepper />);
    const decrease = screen.getByRole('button', { name: 'Decrease pizza' });
    const increase = screen.getByRole('button', { name: 'Increase pizza' });
    expect(decrease).toBeDisabled();
    await user.click(increase);
    await user.click(increase);
    expect(screen.getByRole('status')).toHaveTextContent('3');
    expect(increase).toBeDisabled();
    await user.click(decrease);
    expect(screen.getByRole('status')).toHaveTextContent('2');
  });
});

describe('pageWindow', () => {
  it('shows the first, last and neighbouring pages with gaps', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 4)).toEqual([1, 2, 'gap', 4]);
    expect(pageWindow(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10]);
    expect(pageWindow(10, 10)).toEqual([1, 'gap', 9, 10]);
  });
});
