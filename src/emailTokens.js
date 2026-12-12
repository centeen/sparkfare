// The Brand v1 colours for email. Email cannot read CSS custom properties, so the values are written out here, in one place. They are
// copied from brand/tokens.css (light) and its prefers-color-scheme: dark block (night); tests/k_b8_emails.test.js fails if either differs.
// Gold is the deal signal only: the Deal chip. Nothing else in an email is gold.
export const EMAIL_LIGHT = {
  paper: '#F6F4EF',
  card: '#FCFBF8',
  paperDeep: '#EBE7DE',
  ink: '#1C2533',
  ink2: '#5B6470',
  spark: '#A8561E',
  onSpark: '#F6F4EF',
  sage: '#1B365D',
  // Text on a Sage fill. brand/tokens.css says #FFFFFF; email avoids pure white (dark-mode clients invert it, and tests/email_daily_digest.test.js forbids it),
  // so this is the paper colour, which is 10.9:1 on Slate. The Deal chip text (onSpark) is the same: 5.0:1 on the chip fill.
  onSage: '#F6F4EF',
  line: '#DDD7CB',
};

export const EMAIL_NIGHT = {
  paper: '#0F1B2D',
  card: '#17263D',
  paperDeep: '#1F3150',
  ink: '#EEF1F6',
  ink2: '#AAB4C3',
  sage: '#9DBBE6',
  onSage: '#0F1B2D',
  line: '#2E4262',
};
