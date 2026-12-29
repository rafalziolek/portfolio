export const REVEAL_ARROW_DEFAULTS = {
  variant: 'squash',
  amount: 0.18,
  press: 0.08,
  spring: { type: 'spring', stiffness: 600, damping: 14, mass: 0.8 },
  icon: 'enter',
  animation: 'breathing',
  period: 2.1,
  minOpacity: 0.35,
  returnScale: 0.34,
};

export const TYPE_DEFAULTS = {
  headingWeight: 620,
  bodyWeight: 400,
  position: 'flex-start',
  fontSize: 34,
  mobileFontSize: 16,
  lineHeight: 1.375,
  width: 920,
  letterSpacing: -0.015,
};

export const PILL_DEFAULTS = {
  align: 'left',
  height: 32,
  paddingLeft: 8,
  paddingRight: 11,
  radius: 3,
  fontSize: 13.5,
  weight: 700,
  uppercase: false,
  tracking: 0,
  iconFollowsText: false,
  iconStroke: 0,
  customColors: true,
  lightText: '#ffffff',
  lightBackground: '#000000',
  darkText: '#000000',
  darkBackground: '#ffffff',
  hoverMix: 10,
  pressMix: 18,
}

export const COUNTER_DEFAULTS = {
  style: 'plain',
  placement: 'superscript',
  size: 16,
};

export const PAGE_DEFAULTS = {
  top: 48,
  sides: 64,
  bottom: 160,
  footerFade: 120,
  linkGap: 24,
  scaleFrom: 1280,
  footerEase: [0.58, 0.05, 0.43, 0.98],
  mobileTop: 44,
  mobileSides: 44,
  mobileBottom: 44,
};

export const FONT_DEFAULTS = {
  name: { size: 19.2, weight: 480, letterSpacing: -0.005, lineHeight: 1.3 },
  body: { size: 33, weight: 400, letterSpacing: -0.01, lineHeight: 1.4 },
  stillWanna: { size: 32, weight: 600, letterSpacing: -0.01, lineHeight: 1.375 },
  lineNumbers: { size: 17, weight: 480, style: 'plain', placement: 'superscript' },
  footerLinks: { size: 19.2, weight: 480, letterSpacing: -0.005, lineHeight: 1.3 },
  mobileText: { size: 19, headingWeight: 670, letterSpacing: 0.0032, lineHeight: 1.5 },
};
