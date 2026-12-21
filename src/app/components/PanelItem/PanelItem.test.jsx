import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NO_SUPPORT } from '../../utils/format';
import PanelItem from './PanelItem';

const row = (extra, clickable = true) =>
  render(
    <PanelItem data={{ name: 'hourCycle', ...extra }} clickable={clickable} />
  );

const valueBox = () => document.querySelector('.item-container-value');
const nameBox = () => document.querySelector('.item-container-name');

describe('a row’s tooltip', () => {
  it('says what the row says of its value, then how to copy it', () => {
    row({ value: 'h12', tip: v => `${v} means twelve.` });

    expect(valueBox()).toHaveAttribute(
      'data-tip',
      'h12 means twelve.\nClick to copy'
    );
    // (Said right away, not after the longer wait of the bare hint.)
    expect(valueBox()).not.toHaveAttribute('data-tip-slow');
  });

  it('says only how to copy it when the row has nothing to say, and waits longer for that', () => {
    row({ value: 'h12' });

    expect(valueBox()).toHaveAttribute('data-tip', 'Click to copy');
    expect(valueBox()).toHaveAttribute('data-tip-slow');
    expect(nameBox()).toHaveAttribute('data-tip', 'Click to copy');
  });

  it('says what the row says, and no more, when nothing is copied', () => {
    row({ value: 'h12', tip: () => 'Twelve.' }, false);

    expect(valueBox()).toHaveAttribute('data-tip', 'Twelve.');
    expect(valueBox()).not.toHaveAttribute('role', 'button');
  });

  it('has none at all for a row with nothing to say that is not copied', () => {
    row({ value: 'h12' }, false);

    expect(valueBox()).not.toHaveAttribute('data-tip');
  });

  it('puts the row’s own words on an icon too, in place of the generic ones', () => {
    row({ value: true, tip: v => (v ? 'The page is secure.' : undefined) });

    expect(screen.getByRole('img', { name: 'True' })).toHaveAttribute(
      'data-tip',
      'The page is secure.\nClick to copy'
    );
  });

  it('says what an icon means when the row has nothing more to say', () => {
    row({ value: NO_SUPPORT });

    expect(screen.getByRole('img', { name: 'No Support' })).toHaveAttribute(
      'data-tip',
      expect.stringMatching(/^Not supported: /)
    );
    expect(valueBox()).toHaveAttribute(
      'data-tip',
      expect.stringMatching(/\nClick to copy$/)
    );
  });

  it('is not put out by a tip that throws', () => {
    row({
      value: 'h12',
      tip: () => {
        throw new Error('no');
      },
    });

    expect(screen.getByText('h12')).toBeInTheDocument();
    expect(valueBox()).toHaveAttribute('data-tip', 'Click to copy');
  });

  it('takes the value as the row has it, not as it is written', () => {
    row({ value: ['h12', 'h23'], tip: v => `${v.length} of them.` });

    expect(valueBox().getAttribute('data-tip')).toMatch(/^2 of them\./);
  });
});
