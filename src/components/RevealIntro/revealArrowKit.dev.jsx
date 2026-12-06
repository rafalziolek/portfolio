'use client';

import { useEffect } from 'react';
import { DialRoot, useDialKit } from 'dialkit';
import 'dialkit/styles.css';
import { PILL_DEFAULTS, REVEAL_ARROW_DEFAULTS, TYPE_DEFAULTS } from './revealArrowDefaults';

const REVEAL_ARROW_SCHEMA = {
  variant: {
    type: 'select',
    options: [
      { value: 'down', label: 'Scale down' },
      { value: 'up', label: 'Scale up' },
      { value: 'squash', label: 'Squash & stretch' },
    ],
    default: REVEAL_ARROW_DEFAULTS.variant,
  },
  amount: [REVEAL_ARROW_DEFAULTS.amount, 0, 0.6, 0.01],
  press: [REVEAL_ARROW_DEFAULTS.press, 0.02, 0.3, 0.01],
  spring: REVEAL_ARROW_DEFAULTS.spring,
  icon: {
    type: 'select',
    options: [
      { value: 'arrow', label: 'Arrow' },
      { value: 'enter', label: 'Return' },
    ],
    default: REVEAL_ARROW_DEFAULTS.icon,
  },
  animation: {
    type: 'select',
    options: [
      { value: 'breathing', label: 'Breathing' },
      { value: 'blinking', label: 'Blinking' },
    ],
    default: REVEAL_ARROW_DEFAULTS.animation,
  },
  period: [REVEAL_ARROW_DEFAULTS.period, 0.4, 6, 0.1],
  minOpacity: [REVEAL_ARROW_DEFAULTS.minOpacity, 0, 1, 0.05],
  returnScale: [REVEAL_ARROW_DEFAULTS.returnScale, 0, 0.4, 0.01],
  play: { type: 'action', label: 'Play' },
};

export function useRevealArrow(playArrowRef) {
  return useDialKit('Reveal arrow', REVEAL_ARROW_SCHEMA, {
    persist: true,
    onAction: (path) => path === 'play' && playArrowRef.current(),
  });
}

export function RevealDialRoot() {
  return <DialRoot position='bottom-right' />;
}

const TYPE_SCHEMA = {
  headingWeight: {
    type: 'select',
    options: [
      { value: '530', label: '530 (original)' },
      { value: '600', label: '600' },
      { value: '650', label: '650' },
      { value: '700', label: '700' },
    ],
    default: String(TYPE_DEFAULTS.headingWeight),
  },
  bodyWeight: {
    type: 'select',
    options: [
      { value: '400', label: '400 (original)' },
      { value: '430', label: '430' },
      { value: '450', label: '450' },
      { value: '500', label: '500' },
    ],
    default: String(TYPE_DEFAULTS.bodyWeight),
  },
};

export function TypeDial() {
  const { headingWeight, bodyWeight } = useDialKit('Type', TYPE_SCHEMA, { persist: true });
  useEffect(() => {
    document.documentElement.style.setProperty('--heading-wght', headingWeight);
    document.documentElement.style.setProperty('--body-wght', bodyWeight);
  }, [headingWeight, bodyWeight]);
  return null;
}

const PILL_SCHEMA = {
  height: [PILL_DEFAULTS.height, 24, 56, 1],
  paddingLeft: [PILL_DEFAULTS.paddingLeft, 0, 32, 1],
  paddingRight: [PILL_DEFAULTS.paddingRight, 0, 32, 1],
  radius: [PILL_DEFAULTS.radius, 0, 28, 1],
};

export function PillDial() {
  const { height, paddingLeft, paddingRight, radius } = useDialKit('Mobile button', PILL_SCHEMA, { persist: true });
  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--pill-height', `${height}px`);
    style.setProperty('--pill-padding-left', `${paddingLeft}px`);
    style.setProperty('--pill-padding-right', `${paddingRight}px`);
    style.setProperty('--pill-radius', `${radius}px`);
  }, [height, paddingLeft, paddingRight, radius]);
  return null;
}
