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
  headingWeight: 700,
  bodyWeight: 400,
  fontSize: 14.5,
  width: 400,
  letterSpacing: 0.0039,
};

export const PILL_DEFAULTS = {
  align: 'right',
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
  textColor: '#000000',
  background: '#ffffff',
  hoverMix: 10,
  pressMix: 18,
}

export const MARKS_DEFAULTS = {
  visible: true,
  length: 12,
  gap: 8,
  thickness: 1,
};

export const COUNTER_DEFAULTS = {
  style: 'filled',
  placement: 'superscript',
  size: 11,
};

export const PAGE_DEFAULTS = {
  top: 192,
  bottom: 192,
  mobileTop: 44,
  mobileSides: 44,
  mobileBottom: 44,
};
