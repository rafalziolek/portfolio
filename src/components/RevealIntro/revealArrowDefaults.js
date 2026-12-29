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
  headingWeight: 600,
  bodyWeight: 400,
  position: 'flex-start',
  fontSize: 34,
  mobileFontSize: 16,
  lineHeight: 1.375,
  width: 873,
  letterSpacing: -0.015,
};

export const PILL_DEFAULTS = {
  align: 'left',
  height: 27,
  paddingLeft: 5,
  paddingRight: 9,
  radius: 2,
  fontSize: 17.5,
  weight: 700,
  uppercase: true,
  tracking: -0.01,
  iconFollowsText: false,
  iconStroke: 0.5,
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
  footerFade: 96,
  footerEase: [0.37, 0, 0.63, 1],
  mobileTop: 44,
  mobileSides: 44,
  mobileBottom: 44,
};
