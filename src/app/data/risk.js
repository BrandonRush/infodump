/**
 * A rough guide to how much each value helps a site recognise you: how many
 * different values people have for it, and how often trackers collect it. It
 * is a judgement from public fingerprinting research, not a measurement, and
 * the page says so. Rows that aren't listed aren't a signal worth marking.
 *
 * Keyed by panel title, then row name. (Rows that are only a yes or a no
 * aren't rated; each one tells a site very little by itself.)
 */
export const RISK = {
  Browser: {
    Browser: 'medium',
    Brands: 'high',
    Mobile: 'low',
    userAgent: 'medium',
  },
  'Operating System': {
    'Operating System': 'medium',
  },
  Device: {
    Product: 'medium',
    Manufacturer: 'low',
    Type: 'low',
    platform: 'low',
    hardwareConcurrency: 'medium',
    deviceMemory: 'low',
    maxTouchPoints: 'low',
    'Touch Events': 'low',
    'Keyboard Layout': 'medium',
    Battery: 'low',
  },
  Display: {
    'Screen & Window': 'high',
    'Native Resolution': 'high',
    Color: 'low',
    Orientation: 'low',
    'Multiple Screens': 'low',
    'Refresh Rate': 'low',
  },
  Graphics: {
    GPU: 'high',
    'GPU Vendor': 'medium',
    'Shading Language': 'low',
    'Max Texture Size': 'medium',
    'Max Viewport': 'medium',
    'Max Renderbuffer': 'medium',
    'Max Vertex Attributes': 'low',
    'Max Texture Units': 'low',
    'Max Anisotropy': 'low',
    'Extension Count': 'medium',
    Extensions: 'high',
    'WebGPU Adapter': 'medium',
    'WebGPU Features': 'medium',
  },
  Network: {
    'IP Address': 'high',
    Country: 'medium',
    'Cloudflare Data Center': 'low',
    'User Agent (HTTP Header)': 'medium',
    Transport: 'low',
    Connection: 'low',
    WebRTC: 'high',
  },
  Performance: {
    'Timer Resolution': 'low',
  },
  'Locale & Time': {
    'Time Zone': 'high',
    'UTC Offset': 'medium',
    'Clock vs Cloudflare': 'low',
    languages: 'high',
    Calendar: 'low',
    'Numbering System': 'low',
    'Hour Cycle': 'low',
    'First Day of Week': 'low',
    'Number Format': 'medium',
    'Date Format': 'medium',
  },
  Preferences: {
    colorScheme: 'low',
  },
  Security: {
    cookieEnabled: 'low',
    doNotTrack: 'low',
    'Global Privacy Control': 'low',
    'Automation (webdriver)': 'medium',
    Referrer: 'medium',
  },
  Storage: {
    Usage: 'medium',
  },
  Audio: {
    sampleRate: 'medium',
    baseLatency: 'medium',
    outputLatency: 'medium',
    maxChannelCount: 'low',
  },
  Media: {
    'Speech Voices': 'high',
    'Autoplay Policy': 'low',
  },
  Fonts: {
    'Fonts Found': 'high',
    Installed: 'high',
  },
  Plugins: {
    'Plugin Count': 'low',
    Plugins: 'low',
    pdfViewerEnabled: 'low',
  },
  Canvas: {
    'Fingerprint Image': 'high',
    Fingerprint: 'high',
  },
};

export const RISK_LEVELS = ['high', 'medium', 'low'];

/** The panels, with each rated row given its `risk`. */
export function withRisk(panels) {
  return panels.map(panel => {
    const rated = RISK[panel.title];
    if (!rated) return panel;

    return {
      ...panel,
      data: panel.data.map(row =>
        Object.hasOwn(rated, row.name) ? { ...row, risk: rated[row.name] } : row
      ),
    };
  });
}
