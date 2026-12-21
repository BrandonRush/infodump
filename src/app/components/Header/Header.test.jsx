import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import Header from './Header';

test('Header renders the site name as a heading', () => {
  render(<Header />);
  expect(
    screen.getByRole('heading', { level: 1, name: 'infodump' })
  ).toBeInTheDocument();
});

test('Header is only the name (the buttons are under the search box)', () => {
  render(<Header />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
