import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import Header from './Header';

test('Header renders the site name as a heading', () => {
  render(<Header />);
  expect(
    screen.getByRole('heading', { level: 1, name: 'infodump' })
  ).toBeInTheDocument();
});

test('Header puts what it is given beside the name, and adds no buttons', () => {
  render(
    <Header>
      <input aria-label="Search" />
    </Header>
  );
  expect(
    within(screen.getByRole('banner')).getByRole('textbox', { name: 'Search' })
  ).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
