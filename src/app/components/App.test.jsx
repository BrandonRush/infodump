import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import App from './App';

// In the default order (a window this small has a single column).
const PANEL_TITLES = [
  'Browser',
  'Operating System',
  'Device',
  'Display',
  'Graphics',
  'Network',
  'Performance',
  'Locale & Time',
  'Preferences',
  'Security',
  'Consistency',
  'Permissions',
  'Storage',
  'Audio',
  'Media',
  'Fonts',
  'Web APIs',
  'CSS & JavaScript',
  'Hardware Tests',
  'Plugins',
  'Canvas',
  'Snapshots',
];

const TRACE =
  'ip=203.0.113.7\nuag=Test Agent/1.0\nhttp=http/2\ntls=TLSv1.3\nloc=NZ\ncolo=AKL\nwarp=off\nkex=X25519\n';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(TRACE, { status: 200 }))
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

const panelHeadings = () => screen.getAllByRole('heading', { level: 2 });

describe('App', () => {
  test('renders the header, a search box and every panel on one page', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'infodump'
    );
    expect(
      within(screen.getByRole('banner')).getByRole('textbox', {
        name: 'Search',
      })
    ).toBeVisible();
    expect(panelHeadings().map(heading => heading.textContent)).toEqual(
      PANEL_TITLES
    );
  });

  test('shows every panel’s values without opening anything', () => {
    render(<App />);

    // One row from each kind of panel, all visible at once.
    for (const name of [
      'userAgent', // Browser
      'hardwareConcurrency', // Device
      'Screen & Window', // Display
      'GPU', // Graphics
      'onLine', // Network
      'Load Timeline', // Performance
      'Time Zone', // Locale & Time
      'colorScheme', // Preferences
      'Secure Context', // Security
      'geolocation', // Permissions
      'Usage', // Storage
      'sampleRate', // Audio
      'H.264', // Media
      'Fonts Found', // Fonts
      'Service Workers', // Web APIs
      'Container Queries', // CSS & JavaScript
      'Plugin Count', // Plugins
      'Canvas Support', // Canvas
    ]) {
      expect(screen.getByText(name)).toBeVisible();
    }
    // (The Operating System panel's one row has its own name.)
    expect(
      within(
        screen.getByRole('region', { name: 'Operating System' })
      ).getByText('Operating System', { selector: '.item-entry-name' })
    ).toBeVisible();
  });

  test('shows support and missing values as icons, not words', () => {
    render(<App />);

    // jsdom lacks plenty of APIs, so there are crosses; and some ticks too.
    expect(
      screen.getAllByRole('img', { name: 'No Support' }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('img', { name: 'Supported' }).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('No Support')).toBeNull();
    expect(screen.queryByText('Supported')).toBeNull();
    expect(screen.queryByText('Not Found')).toBeNull();
    // ...nor true/false, which are ticks and crosses too.
    expect(
      screen.queryByText(/^(true|false|granted|denied|prompt)$/)
    ).toBeNull();
    expect(
      screen.getAllByRole('img', { name: /^(True|False)$/ }).length
    ).toBeGreaterThan(0);
  });

  test('shows what has been granted, denied or left to ask as icons', async () => {
    const states = { geolocation: 'granted', camera: 'denied', midi: 'prompt' };
    Object.defineProperty(window.navigator, 'permissions', {
      configurable: true,
      value: {
        query: async ({ name }) => ({ state: states[name] ?? 'prompt' }),
      },
    });

    try {
      render(<App />);
      // These rows are placeholders until the permission has been read, so
      // look for the row again each time.
      const statusOf = (name, label) =>
        waitFor(() =>
          expect(
            within(screen.getByText(name).closest('.chip')).getByRole('img', {
              name: label,
            })
          ).toBeVisible()
        );

      await statusOf('geolocation', 'Granted');
      await statusOf('camera', 'Denied');
      await statusOf('midi', /^Prompt/);
      expect(screen.queryByText(/^(granted|denied|prompt)$/)).toBeNull();
    } finally {
      Reflect.deleteProperty(window.navigator, 'permissions');
    }
  });

  test('shows the browser and OS logos as decorative, theme-colored masks', () => {
    const { container } = render(<App />);

    // Masks (not images), so the logo takes the theme color instead of
    // carrying its own, possibly light, background.
    const logos = container.querySelectorAll('.panel-art');
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      expect(logo).toHaveAttribute('aria-hidden', 'true');
      expect(logo.style.getPropertyValue('--art')).toMatch(/^url\(.*\.svg\)$/);
    }
    expect(container.querySelector('img.panel-art')).toBeNull();
  });

  test('fills in the async values (IP, HTTP user agent, TLS)', async () => {
    render(<App />);

    expect(await screen.findByText('203.0.113.7')).toBeVisible();
    expect(await screen.findByText('Test Agent/1.0')).toBeVisible();
    // The connection's details are one row of tags, and the data center
    // has the city beside its code.
    expect(await screen.findByText('TLS 1.3')).toBeVisible();
    expect(screen.getByText('HTTP/2')).toBeVisible();
    expect(screen.getByText('X25519')).toBeVisible();
    expect(screen.queryByText('Post-quantum')).toBeNull();
    expect(screen.getByText('Auckland (AKL)')).toBeVisible();
    expect(screen.getByText('🇳🇿 New Zealand (NZ)')).toBeVisible();
  });

  test('copies a value and shows a notification', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByText('userAgent'));

    expect(await screen.findByText('Copied to clipboard!')).toBeVisible();
    expect(await navigator.clipboard.readText()).toBe('userAgent');
  });

  test('search hides the panels that do not match, and clearing restores them', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'plugins');

    expect(panelHeadings().map(heading => heading.textContent)).toEqual([
      'Plugins',
    ]);

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(panelHeadings()).toHaveLength(PANEL_TITLES.length);
  });

  test('the fingerprint and refresh buttons are chips under the search box, not in the header', () => {
    render(<App />);

    const search = screen.getByRole('textbox', { name: 'Search' });
    const tools = screen.getByRole('group', { name: 'Page tools' });
    expect(
      search.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      within(tools).getByRole('button', { name: 'Fingerprint' })
    ).toBeVisible();
    expect(
      within(tools).getByRole('button', { name: 'Refresh' })
    ).toBeVisible();
    expect(
      within(screen.getByRole('banner')).queryByRole('button')
    ).not.toBeInTheDocument();
  });

  test('says so when nothing matches', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'zzzzzz');

    expect(screen.getByText('No panels match “zzzzzz”.')).toBeVisible();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });

  describe('searching for a value', () => {
    const box = () => screen.getByRole('textbox', { name: 'Search' });
    const articleOf = name =>
      screen
        .getByText(name, { selector: '.item-entry-name' })
        .closest('article');

    test('finds what a row says, and marks the row', async () => {
      const user = userEvent.setup();
      render(<App />);
      await screen.findByText('Auckland (AKL)');

      await user.type(box(), 'auckland');

      await waitFor(() =>
        expect(panelHeadings().map(heading => heading.textContent)).toContain(
          'Network'
        )
      );
      expect(articleOf('Cloudflare Data Center')).toHaveClass('item-match');
      expect(articleOf('Country')).not.toHaveClass('item-match');
    });

    test('finds a value that arrives while it is looking', async () => {
      const user = userEvent.setup();
      render(<App />);

      // Typed at once, before the lookups have come back.
      await user.type(box(), 'auckland');

      await waitFor(() =>
        expect(articleOf('Cloudflare Data Center')).toHaveClass('item-match')
      );
    });

    test('finds a row by all the words, in any order', async () => {
      const user = userEvent.setup();
      render(<App />);
      await screen.findByText('Auckland (AKL)');

      await user.type(box(), 'akl data');
      await waitFor(() =>
        expect(articleOf('Cloudflare Data Center')).toHaveClass('item-match')
      );
    });

    test('puts the query in the address, and takes it out again', async () => {
      const user = userEvent.setup();
      render(<App />);

      await user.type(box(), 'plugins');
      expect(window.location.search).toBe('?q=plugins');

      await user.click(screen.getByRole('button', { name: 'Clear search' }));
      expect(window.location.search).toBe('');
    });

    test('starts from the query in the address', () => {
      window.history.replaceState(null, '', '/?q=plugins');
      render(<App />);

      expect(box()).toHaveValue('plugins');
      expect(panelHeadings().map(heading => heading.textContent)).toEqual([
        'Plugins',
      ]);
    });

    test('/ jumps to the box without typing a slash in it', async () => {
      const user = userEvent.setup();
      render(<App />);
      // The box has the focus on load; click somewhere else.
      await user.click(document.body);
      expect(box()).not.toHaveFocus();

      await user.keyboard('/');

      expect(box()).toHaveFocus();
      expect(box()).toHaveValue('');
    });

    test('/ is just a slash once you are typing', async () => {
      const user = userEvent.setup();
      render(<App />);

      await user.click(box());
      await user.keyboard('a/b');

      expect(box()).toHaveValue('a/b');
    });

    test('/ leaves a browser shortcut alone', async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(document.body);

      await user.keyboard('{Control>}/{/Control}');
      expect(box()).not.toHaveFocus();
    });
  });

  describe('layout', () => {
    const titles = () => panelHeadings().map(heading => heading.textContent);

    test('restores the arrangement saved from last time', () => {
      // (the last two panels moved to the front)
      const saved = [[...PANEL_TITLES.slice(-2), ...PANEL_TITLES.slice(0, -2)]];
      localStorage.setItem('infodump.layout', JSON.stringify({ 1: saved }));

      render(<App />);

      expect(titles()).toEqual(saved[0]);
    });

    test('ignores a saved arrangement that is not usable', () => {
      localStorage.setItem('infodump.layout', '{not json');
      render(<App />);
      expect(titles()).toEqual(PANEL_TITLES);
    });

    test('puts a panel that was added since into the saved arrangement', () => {
      const saved = [PANEL_TITLES.filter(title => title !== 'Fonts').reverse()];
      localStorage.setItem('infodump.layout', JSON.stringify({ 1: saved }));

      render(<App />);

      expect(titles()).toHaveLength(PANEL_TITLES.length);
      expect(titles()).toContain('Fonts');
    });

    test('offers to reset a custom arrangement', async () => {
      const user = userEvent.setup();
      const saved = [[...PANEL_TITLES].reverse()];
      localStorage.setItem('infodump.layout', JSON.stringify({ 1: saved }));
      render(<App />);
      expect(titles()).toEqual(saved[0]);

      await user.click(screen.getByRole('button', { name: 'Reset layout' }));

      expect(titles()).toEqual(PANEL_TITLES);
      expect(localStorage.getItem('infodump.layout')).toBeNull();
      expect(
        screen.queryByRole('button', { name: 'Reset layout' })
      ).not.toBeInTheDocument();
    });

    test('has no reset button until something has been rearranged', () => {
      render(<App />);
      expect(
        screen.queryByRole('button', { name: 'Reset layout' })
      ).not.toBeInTheDocument();
    });

    test('every panel has a handle to move it by', () => {
      render(<App />);
      expect(screen.getAllByRole('button', { name: /^Move / })).toHaveLength(
        PANEL_TITLES.length
      );
    });

    test('the handles are locked while a search is hiding panels', async () => {
      const user = userEvent.setup();
      render(<App />);

      await user.type(
        screen.getByRole('textbox', { name: 'Search' }),
        'plugins'
      );

      expect(
        screen.getByRole('button', { name: 'Move Plugins' })
      ).toBeDisabled();
    });
  });
});

describe('richer displays', () => {
  // Stands in for a browser API for one test, and puts things back after.
  const provide = (name, value) => {
    Object.defineProperty(window.navigator, name, {
      configurable: true,
      value,
    });
    return () => Reflect.deleteProperty(window.navigator, name);
  };

  const meterOf = name => screen.findByRole('meter', { name });

  test('shows how full the storage is as a bar', async () => {
    const restore = provide('storage', {
      estimate: async () => ({ usage: 50 * 1024 ** 2, quota: 200 * 1024 ** 2 }),
    });

    try {
      render(<App />);
      const meter = await meterOf('Usage');

      expect(meter).toHaveAttribute('aria-valuenow', '25');
      expect(meter).toHaveAttribute('aria-valuetext', '50 MB of 200 MB');
      expect(meter).not.toHaveClass('meter-warn');
    } finally {
      restore();
    }
  });

  test('warns when the storage is nearly full', async () => {
    const restore = provide('storage', {
      estimate: async () => ({ usage: 90, quota: 100 }),
    });

    try {
      render(<App />);
      expect(await meterOf('Usage')).toHaveClass('meter-warn');
    } finally {
      restore();
    }
  });

  test('shows the battery, and that it is charging, in one bar', async () => {
    const restore = provide('getBattery', async () => ({
      level: 0.8,
      charging: true,
    }));

    try {
      render(<App />);
      const meter = await meterOf('Battery');

      expect(meter).toHaveAttribute('aria-valuenow', '80');
      expect(meter).toHaveAttribute('aria-valuetext', '80%, Charging');
      // Charging is part of the Battery row now, not a row of its own.
      expect(
        screen.queryByText('Charging', { selector: '.item-entry-name' })
      ).toBeNull();
    } finally {
      restore();
    }
  });

  test('reads the battery again when the readings are refreshed', async () => {
    const user = userEvent.setup();
    let level = 0.8;
    const restore = provide('getBattery', async () => ({
      level,
      charging: false,
    }));

    try {
      render(<App />);
      expect(await meterOf('Battery')).toHaveAttribute('aria-valuenow', '80');

      level = 0.4;
      await user.click(screen.getByRole('button', { name: 'Refresh' }));
      await waitFor(() =>
        expect(screen.getByRole('meter', { name: 'Battery' })).toHaveAttribute(
          'aria-valuenow',
          '40'
        )
      );
    } finally {
      restore();
    }
  });

  test('warns about a low battery that is not charging', async () => {
    const restore = provide('getBattery', async () => ({
      level: 0.1,
      charging: false,
    }));

    try {
      render(<App />);
      const meter = await meterOf('Battery');

      expect(meter).toHaveClass('meter-warn');
      expect(meter).toHaveAttribute('aria-valuetext', '10%');
    } finally {
      restore();
    }
  });

  test('draws a battery that cannot be read as a plain cross, not a bar', async () => {
    render(<App />);

    await waitFor(() =>
      expect(
        within(screen.getByText('Battery').closest('article')).getByRole(
          'img',
          { name: 'No Support' }
        )
      ).toBeVisible()
    );
    expect(screen.queryByRole('meter', { name: 'Battery' })).toBeNull();
  });

  test('packs yes/no support rows into a grid', () => {
    render(<App />);

    const panel = screen
      .getByRole('heading', { name: 'Web APIs' })
      .closest('section');
    const chips = within(panel).getAllByRole('listitem');
    expect(chips.length).toBeGreaterThan(10);
    expect(chips.every(chip => chip.classList.contains('chip'))).toBe(true);
  });
});

describe('live updates', () => {
  // (A yes/no row is a chip, any other an article.)
  const rowOf = name =>
    within(screen.getByText(name).closest('article, .chip'));
  const articleOf = name => screen.getByText(name).closest('article, .chip');

  // Stands in for a browser API for one test, and puts things back after.
  const provide = (name, value) => {
    Object.defineProperty(window.navigator, name, {
      configurable: true,
      value,
    });
    return () => Reflect.deleteProperty(window.navigator, name);
  };

  const fire = type => act(() => void window.dispatchEvent(new Event(type)));

  test('a row changes when the browser says it has, and lights up', async () => {
    const onLine = vi
      .spyOn(window.navigator, 'onLine', 'get')
      .mockReturnValue(true);
    render(<App />);
    expect(rowOf('onLine').getByRole('img', { name: 'True' })).toBeVisible();
    expect(articleOf('onLine')).not.toHaveClass('changed-a');

    onLine.mockReturnValue(false);
    fire('offline');

    await waitFor(() =>
      expect(rowOf('onLine').getByRole('img', { name: 'False' })).toBeVisible()
    );
    expect(articleOf('onLine')).toHaveClass('changed-a');
  });

  test('a row that has not changed does not light up', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true);
    render(<App />);

    fire('offline'); // (the value, in fact, is the same)
    await act(async () => {});
    expect(articleOf('onLine')).not.toHaveClass('changed-a');
  });

  test('the battery follows its own events', async () => {
    const battery = Object.assign(new EventTarget(), {
      level: 0.8,
      charging: false,
    });
    const restore = provide('getBattery', async () => battery);

    try {
      render(<App />);
      expect(
        await screen.findByRole('meter', { name: 'Battery' })
      ).toHaveAttribute('aria-valuenow', '80');

      battery.level = 0.3;
      act(() => void battery.dispatchEvent(new Event('levelchange')));
      await waitFor(() =>
        expect(screen.getByRole('meter', { name: 'Battery' })).toHaveAttribute(
          'aria-valuenow',
          '30'
        )
      );

      battery.charging = true;
      act(() => void battery.dispatchEvent(new Event('chargingchange')));
      await waitFor(() =>
        expect(screen.getByRole('meter', { name: 'Battery' })).toHaveAttribute(
          'aria-valuetext',
          '30%, Charging'
        )
      );
    } finally {
      restore();
    }
  });

  test('a permission changed in the browser changes its chip', async () => {
    const statuses = {};
    const status = name =>
      (statuses[name] ??= Object.assign(new EventTarget(), {
        state: 'prompt',
      }));
    const restore = provide('permissions', {
      query: async ({ name }) => status(name),
    });
    const chipOf = name => within(screen.getByText(name).closest('.chip'));

    try {
      render(<App />);
      await waitFor(() =>
        expect(
          chipOf('camera').getByRole('img', { name: /^Prompt/ })
        ).toBeVisible()
      );

      status('camera').state = 'granted';
      act(() => void status('camera').dispatchEvent(new Event('change')));
      await waitFor(() =>
        expect(
          chipOf('camera').getByRole('img', { name: 'Granted' })
        ).toBeVisible()
      );
      expect(screen.getByText('camera').closest('.chip')).toHaveClass(
        'changed-a'
      );
      // ...and not the others.
      expect(
        chipOf('midi').getByRole('img', { name: /^Prompt/ })
      ).toBeVisible();
    } finally {
      restore();
    }
  });

  test('says when Cloudflare can’t be reached, until it can', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    render(<App />);

    const rowOf = name => screen.getByText(name).closest('article');
    const rows = [
      'IP Address',
      'Country',
      'Cloudflare Data Center',
      'User Agent (HTTP Header)',
      'Transport',
      'Clock vs Cloudflare',
    ];
    await waitFor(() =>
      expect(screen.getAllByText('Couldn’t reach Cloudflare')).toHaveLength(
        rows.length
      )
    );
    for (const name of rows) {
      expect(rowOf(name), name).toHaveTextContent('Couldn’t reach Cloudflare');
      expect(
        rowOf(name).querySelector('.item-container-value'),
        name
      ).toHaveAttribute('data-tip', expect.stringMatching(/blocker/));
    }

    vi.mocked(fetch).mockImplementation(
      async () => new Response(TRACE, { status: 200 })
    );
    fire('online');
    expect(await screen.findByText('203.0.113.7')).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByText('Couldn’t reach Cloudflare')).toBeNull()
    );
  });

  test('asks again who the server sees you as when the network comes back', async () => {
    render(<App />);
    expect(await screen.findByText('203.0.113.7')).toBeVisible();

    vi.mocked(fetch).mockImplementation(
      async () =>
        new Response(TRACE.replace('203.0.113.7', '198.51.100.9'), {
          status: 200,
        })
    );
    fire('online');

    expect(await screen.findByText('198.51.100.9')).toBeVisible();
    expect(screen.queryByText('203.0.113.7')).toBeNull();
  });
});

describe('hardware tests, asking for permissions and snapshots', () => {
  // Stands in for a browser API for one test, and puts things back after.
  const provide = (name, value) => {
    Object.defineProperty(window.navigator, name, {
      configurable: true,
      value,
    });
    return () => Reflect.deleteProperty(window.navigator, name);
  };
  const panelNamed = title =>
    within(screen.getByRole('heading', { name: title }).closest('section'));

  test('the hardware tests are on the page, and ask for nothing until pressed', async () => {
    const getUserMedia = vi.fn();
    const restore = provide('mediaDevices', { getUserMedia });

    try {
      render(<App />);
      await act(async () => {});
      const panel = panelNamed('Hardware Tests');

      for (const name of [
        'Speaker Test',
        'Microphone Test',
        'Camera Test',
        'Voice Test',
        'Gamepad Test',
        'Keyboard Test',
        'Pointer Test',
        'Screen Test',
        'Motion Test',
      ]) {
        expect(panel.getByText(name)).toBeVisible();
      }
      expect(getUserMedia).not.toHaveBeenCalled();

      // What this browser can do gets controls...
      expect(
        within(panel.getByText('Camera Test').closest('article')).getByRole(
          'button',
          { name: 'Start' }
        )
      ).toBeVisible();
      expect(
        within(panel.getByText('Screen Test').closest('article')).getByRole(
          'button',
          { name: 'Start' }
        )
      ).toBeVisible();
      expect(panel.getByRole('group', { name: 'Pointer pad' })).toBeVisible();
      expect(panel.getByText('Click here, then press a key.')).toBeVisible();
      // ...and what it can't gets the usual icon (jsdom has no gamepads).
      expect(
        within(panel.getByText('Gamepad Test').closest('article')).getByRole(
          'img',
          { name: 'No Support' }
        )
      ).toBeVisible();
      // The motion test offers what there is to try: a tilt, but no buzzer.
      const motion = within(panel.getByText('Motion Test').closest('article'));
      expect(motion.getByRole('button', { name: 'Tilt' })).toBeVisible();
      expect(motion.queryByRole('button', { name: 'Vibrate' })).toBeNull();
    } finally {
      restore();
    }
  });

  test('a permission still waiting to be asked is asked when its chip is pressed', async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn(success => success({}));
    const restoreGeo = provide('geolocation', { getCurrentPosition });
    const restorePermissions = provide('permissions', {
      query: async () => Object.assign(new EventTarget(), { state: 'prompt' }),
    });

    try {
      render(<App />);
      const button = await screen.findByRole('button', {
        name: 'Ask for geolocation permission',
      });
      expect(getCurrentPosition).not.toHaveBeenCalled();

      await user.click(button);
      expect(getCurrentPosition).toHaveBeenCalledTimes(1);
      // A permission this browser has no way to ask for isn't a button.
      expect(
        screen.queryByRole('button', { name: /Ask for camera/ })
      ).toBeNull();
    } finally {
      restoreGeo();
      restorePermissions();
    }
  });

  test('the tracking lens marks the rows that give you away, and says what the marks mean', async () => {
    const user = userEvent.setup();
    render(<App />);
    const rowOf = name => screen.getByText(name).closest('article');
    expect(rowOf('Time Zone').className).not.toMatch(/risk-/);
    expect(screen.queryByText(/a rough guide/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Fingerprint' }));

    expect(rowOf('Time Zone')).toHaveClass('risk-high');
    expect(rowOf('hardwareConcurrency')).toHaveClass('risk-medium');
    expect(rowOf('Color')).toHaveClass('risk-low');
    // What isn't a signal isn't marked.
    expect(rowOf('appName').className).not.toMatch(/risk-/);
    expect(screen.getByText(/a rough guide/)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Fingerprint' }));
    expect(rowOf('Time Zone').className).not.toMatch(/risk-/);
    expect(screen.queryByText(/a rough guide/)).toBeNull();
  });

  test('a snapshot of the page matches the page, and shows what changes after it', async () => {
    const user = userEvent.setup();
    let saved;
    URL.createObjectURL = vi.fn(blob => {
      saved = blob;
      return 'blob:snapshot';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<App />);
    expect(await screen.findByText('203.0.113.7')).toBeVisible();
    const panel = panelNamed('Snapshots');

    await user.click(panel.getByRole('button', { name: 'Save snapshot' }));
    const text = await saved.text();
    const file = () =>
      new File([text], 'saved.json', { type: 'application/json' });
    // The panels that are controls, not readings, aren't in it.
    const { rows } = JSON.parse(text);
    expect(Object.keys(rows)).not.toContain('Hardware Tests');
    expect(Object.keys(rows)).not.toContain('Snapshots');
    expect(rows.Network['IP Address']).toBe('203.0.113.7');

    await user.upload(panel.getByLabelText('Snapshot file'), file());
    expect(await panel.findByRole('status')).toHaveTextContent(
      'Nothing differs from the snapshot.'
    );

    // Something about this visitor changes (a language setting, say).
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fr-FR']);
    await user.click(panel.getByRole('button', { name: 'Compare again' }));

    // The list of languages, and the check that they agree with the one
    // language the browser names.
    expect(panel.getByRole('status')).toHaveTextContent('2 values differ');
    const row = panel.getByText('Locale & Time › languages').closest('li');
    expect(within(row).getByText('fr-FR, formats as en-US')).toBeVisible();
    expect(within(row).getByText('en-US, en')).toBeVisible();
    expect(panel.getByText('Consistency › Languages agree')).toBeVisible();
  });
});

describe('the richer rows', () => {
  test('the user agent is an ordinary value: the whole string, as text', () => {
    render(<App />);

    const row = screen
      .getByText('userAgent', { selector: '.item-entry-name' })
      .closest('article');
    expect(row).toHaveTextContent(window.navigator.userAgent);
    expect(row.querySelector('.ua-token')).toBeNull();
  });

  test('a font can be tried by name, even where fonts cannot be measured', async () => {
    const user = userEvent.setup();
    render(<App />);

    // jsdom has no canvas, which is what the measuring is done with.
    await user.type(
      screen.getByRole('textbox', { name: 'Font name' }),
      'Georgia'
    );
    expect(screen.getByText(/won’t let a page measure fonts/)).toBeVisible();
  });
});

describe('refreshing', () => {
  const rowOf = name =>
    within(screen.getByText(name).closest('article, .chip'));

  test('reads live values and lookups again, without reloading, and says so', async () => {
    const user = userEvent.setup();
    const onLine = vi
      .spyOn(window.navigator, 'onLine', 'get')
      .mockReturnValue(true);
    render(<App />);
    expect(rowOf('onLine').getByRole('img', { name: 'True' })).toBeVisible();
    expect(await screen.findByText('203.0.113.7')).toBeVisible();

    onLine.mockReturnValue(false);
    vi.mocked(fetch).mockImplementation(
      async () =>
        new Response(TRACE.replace('203.0.113.7', '198.51.100.9'), {
          status: 200,
        })
    );
    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(rowOf('onLine').getByRole('img', { name: 'False' })).toBeVisible();
    expect(await screen.findByText('198.51.100.9')).toBeVisible();
    expect(screen.queryByText('203.0.113.7')).toBeNull();
    expect(
      await screen.findByText('Readings refreshed', {}, { timeout: 3000 })
    ).toBeVisible();
  });

  test('follows the user agent when it changes, as it does with device emulation', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.queryByText(/· Presto/)).toBeNull();

    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Opera/9.80 (Windows NT 6.1; U; en) Presto/2.12.388 Version/12.16'
    );
    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    // The browser, its version and its engine are one row.
    expect(screen.getByText(/Opera 12\.16 · Presto/)).toBeVisible();
    expect(rowOf('userAgent').getByText(/Presto\/2\.12\.388/)).toBeVisible();
  });

  test('does not reveal what has not been asked for', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(screen.getByRole('button', { name: 'Reveal' })).toBeVisible();
  });
});
