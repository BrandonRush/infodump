import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NO_SUPPORT, NOT_FOUND, SUPPORTED } from '../../utils/format';
import Badge from './Badge';

// Every word that is shown as an icon: its accessible name, the icon, and
// what hovering it says.
const ICONS = [
  [SUPPORTED, 'Supported', 'ion-md-checkmark-circle', /^Supported: /],
  [NO_SUPPORT, 'No Support', 'ion-md-close-circle', /^Not supported: /],
  [NOT_FOUND, 'Not Found', 'ion-md-help-circle', /^Not found: /],
  ['true', 'True', 'ion-md-checkmark-circle', /^Yes/],
  ['false', 'False', 'ion-md-close-circle', /^No/],
  ['granted', 'Granted', 'ion-md-checkmark-circle', /^Granted: /],
  ['denied', 'Denied', 'ion-md-close-circle', /^Denied: /],
  [
    'prompt',
    'Prompt (will ask)',
    'ion-md-remove-circle-outline',
    /^Not decided/,
  ],
];

describe('Badge', () => {
  it.each(ICONS)(
    'shows "%s" as an icon named "%s"',
    (body, name, icon, meaning) => {
      const { container } = render(<Badge body={body} />);

      const image = screen.getByRole('img', { name });
      // A tooltip says what it means, and it is not a native one as well.
      expect(image.getAttribute('data-tip')).toMatch(meaning);
      expect(image).not.toHaveAttribute('title');
      expect(container.querySelector(`.${icon}`)).not.toBeNull();
      expect(screen.queryByText(body)).toBeNull();
    }
  );

  it('lets a row say more than the icon does', () => {
    render(<Badge body="true" tip="Yes: the page is secure." />);

    expect(screen.getByRole('img', { name: 'True' })).toHaveAttribute(
      'data-tip',
      'Yes: the page is secure.'
    );
  });

  it('colours yes and no differently, and gives each its own shape', () => {
    const { container } = render(
      <>
        <Badge body="true" />
        <Badge body="denied" />
        <Badge body="prompt" />
        <Badge body={NOT_FOUND} />
      </>
    );

    expect(container.querySelector('.status-yes')).not.toBeNull();
    expect(container.querySelector('.status-no')).not.toBeNull();
    expect(container.querySelector('.status-ask')).not.toBeNull();
    expect(container.querySelector('.status-unknown')).not.toBeNull();
  });

  it('keeps ordinary values as text, even ones that contain those words', () => {
    render(
      <>
        <Badge body="constructor" />
        <Badge body="Supported by some" />
        <Badge body="Not Found, really" />
        <Badge body="true story" />
        <Badge body="True" />
        <Badge body="denied, twice" />
      </>
    );

    for (const text of [
      'constructor',
      'Supported by some',
      'Not Found, really',
      'true story',
      'True',
      'denied, twice',
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.queryByRole('img')).toBeNull();
  });
});
