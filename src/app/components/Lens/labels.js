/** What each rating means, for the tooltip on a marked row. */
export const RISK_MEANINGS = {
  high: 'High identifiability: few browsers share this value, so it helps sites pick you out.',
  medium:
    'Medium identifiability: it narrows you down, but plenty of browsers share it.',
  low: 'Low identifiability: nearly every browser reports the same.',
};

/** What each rating is called, for the legend and for screen readers. */
export const RISK_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};
