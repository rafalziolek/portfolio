'use client';

import { useEffect, useState } from 'react';
import { DialRoot, useDialKit } from 'dialkit';
import 'dialkit/styles.css';
import { COUNTER_DEFAULTS, PAGE_DEFAULTS, PILL_DEFAULTS, REVEAL_ARROW_DEFAULTS, TYPE_DEFAULTS } from './revealArrowDefaults';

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

function springToCss(spring = {}) {
  if (spring.type === 'easing') {
    const ease = Array.isArray(spring.ease) && spring.ease.length === 4 ? spring.ease : [0.25, 0.1, 0.25, 1];
    return {
      duration: `${Math.round(Math.max(0, spring.duration ?? 0.3) * 1000)}ms`,
      easing: `cubic-bezier(${ease.join(', ')})`,
    };
  }
  const simple =
    spring.stiffness == null &&
    spring.damping == null &&
    (spring.visualDuration != null || spring.bounce != null);
  const mass = Math.max(0.01, spring.mass ?? 1);
  const visualDuration = Math.max(0.05, spring.visualDuration ?? 0.3);
  const bounce = Math.min(0.99, Math.max(0, spring.bounce ?? 0.25));
  const stiffness = Math.max(
    1,
    simple ? Math.pow((2 * Math.PI) / visualDuration, 2) * mass : spring.stiffness ?? 600
  );
  const damping = Math.max(
    0.01,
    simple ? (1 - bounce) * ((4 * Math.PI) / visualDuration) * mass : spring.damping ?? 14
  );
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const at = (t) => {
    if (Math.abs(zeta - 1) < 1e-6) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
    }
    const r1 = -w0 * (zeta - Math.sqrt(zeta * zeta - 1));
    const r2 = -w0 * (zeta + Math.sqrt(zeta * zeta - 1));
    return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
  };
  let dur = 0.1;
  while (dur < 5) {
    let settled = true;
    for (let k = 0; k < 10; k++) {
      if (Math.abs(1 - at(dur + k * 0.01)) > 0.001) {
        settled = false;
        break;
      }
    }
    if (settled) break;
    dur += 0.05;
  }
  const steps = 30;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    pts.push(Number((i === 0 ? 0 : i === steps ? 1 : at((dur * i) / steps)).toFixed(4)));
  }
  return { duration: `${Math.round(dur * 1000)}ms`, easing: `linear(${pts.join(', ')})` };
}

export function useRevealArrow(playArrowRef) {
  const arrow = useDialKit('Reveal arrow', REVEAL_ARROW_SCHEMA, {
    persist: true,
    onAction: (path) => path === 'play' && playArrowRef.current(),
  });
  const { icon, variant, amount, returnScale, press, spring } = arrow;
  useEffect(() => {
    const style = document.documentElement.style;
    const pressTransform =
      icon === 'enter'
        ? `scale(${1 + returnScale})`
        : variant === 'up'
        ? `scale(${1 + amount})`
        : variant === 'squash'
        ? `scale(${1 + amount}, ${1 - amount})`
        : `scale(${1 - amount})`;
    const { duration, easing } = springToCss(spring);
    style.setProperty('--reveal-press-duration', `${Math.round(press * 1000)}ms`);
    style.setProperty('--arrow-press-transform', pressTransform);
    style.setProperty('--reveal-spring-duration', duration);
    style.setProperty('--reveal-spring-ease', easing);
    return () => {
      style.removeProperty('--reveal-press-duration');
      style.removeProperty('--arrow-press-transform');
      style.removeProperty('--reveal-spring-duration');
      style.removeProperty('--reveal-spring-ease');
    };
  }, [icon, variant, amount, returnScale, press, spring]);
  return arrow;
}

export function RevealDialRoot() {
  return <DialRoot position='bottom-right' />;
}

function legacyValues(key) {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    return parsed && typeof parsed.values === 'object' && parsed.values ? parsed.values : {};
  } catch {
    return {};
  }
}

const pick = (value, fallback) => (value === undefined || value === null || value === '' ? fallback : Number.isNaN(Number(value)) ? value : Number(value));

function buildFontsSchema() {
  const type = legacyValues('dialkit:portfolio-type-v5');
  const counter = legacyValues('dialkit:portfolio-line-numbers-v3');
  const sizes = legacyValues('dialkit:portfolio-name-footer-size-v1');
  const headingWeight = pick(type.headingWeight, TYPE_DEFAULTS.headingWeight);
  const bodySize = pick(type.fontSize, TYPE_DEFAULTS.fontSize);
  const tracking = pick(type.letterSpacing, TYPE_DEFAULTS.letterSpacing);
  const lineHeight = pick(type.lineHeight, TYPE_DEFAULTS.lineHeight);
  return {
    name: {
      size: [pick(sizes.name, 25), 8, 100, 0.5],
      weight: [headingWeight, 400, 700, 1],
      letterSpacing: [-0.01, -0.05, 0.1, 0.0005],
      lineHeight: [1.3, 0.8, 3, 0.01],
    },
    body: {
      size: [bodySize, 8, 100, 0.5],
      weight: [pick(type.bodyWeight, TYPE_DEFAULTS.bodyWeight), 400, 700, 1],
      letterSpacing: [tracking, -0.05, 0.1, 0.0005],
      lineHeight: [lineHeight, 0.8, 3, 0.01],
    },
    stillWanna: {
      size: [bodySize, 8, 100, 0.5],
      weight: [headingWeight, 400, 700, 1],
      letterSpacing: [tracking, -0.05, 0.1, 0.0005],
      lineHeight: [lineHeight, 0.8, 3, 0.01],
    },
    lineNumbers: {
      size: [pick(counter.size, COUNTER_DEFAULTS.size), 8, 40, 0.5],
      weight: [500, 400, 700, 1],
      style: {
        type: 'select',
        options: [
          { value: 'filled', label: 'Filled circle' },
          { value: 'outline', label: 'Outline circle' },
          { value: 'plain', label: 'Plain number' },
        ],
        default: pick(counter.style, COUNTER_DEFAULTS.style),
      },
      placement: {
        type: 'select',
        options: [
          { value: 'superscript', label: 'Superscript' },
          { value: 'text', label: 'Normal text' },
        ],
        default: pick(counter.placement, COUNTER_DEFAULTS.placement),
      },
    },
    footerLinks: {
      size: [pick(sizes.footer, 25), 8, 100, 0.5],
      weight: [headingWeight, 400, 700, 1],
      letterSpacing: [-0.01, -0.05, 0.1, 0.0005],
      lineHeight: [1.3, 0.8, 3, 0.01],
    },
    mobileText: {
      size: [pick(type.mobileFontSize, TYPE_DEFAULTS.mobileFontSize), 8, 100, 0.5],
      headingWeight: [700, 400, 700, 1],
      letterSpacing: [0.0032, -0.05, 0.1, 0.0001],
      lineHeight: [1.5, 0.8, 3, 0.01],
    },
  };
}

const COUNTER_STYLES = {
  filled: { style: 'decimal', features: "'ss12'", mono: 0 },
  outline: { style: 'intro-circled', features: 'normal', mono: 0 },
  plain: { style: 'decimal', features: "'tnum'", mono: 100 },
};

export function TypeDial() {
  const [schema] = useState(buildFontsSchema);
  const { name, body, stillWanna, lineNumbers, footerLinks, mobileText } = useDialKit('Fonts', schema, { id: 'portfolio-fonts-v1', persist: { key: 'dialkit:portfolio-fonts-v1' } });
  const values = [name, body, stillWanna, lineNumbers, footerLinks, mobileText].flatMap((group) => Object.values(group));
  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--portfolio-name-size-n', `${name.size}`);
    style.setProperty('--portfolio-name-weight', `${name.weight}`);
    style.setProperty('--portfolio-name-tracking', `${name.letterSpacing}em`);
    style.setProperty('--portfolio-name-line-height', `${name.lineHeight}`);
    style.setProperty('--portfolio-font-size-desktop-n', `${body.size}`);
    style.setProperty('--portfolio-weight-body', `${body.weight}`);
    style.setProperty('--portfolio-tracking-desktop', `${body.letterSpacing}em`);
    style.setProperty('--portfolio-line-height-desktop', `${body.lineHeight}`);
    style.setProperty('--portfolio-emphasis-size-n', `${stillWanna.size}`);
    style.setProperty('--portfolio-emphasis-weight', `${stillWanna.weight}`);
    style.setProperty('--portfolio-emphasis-tracking', `${stillWanna.letterSpacing}em`);
    style.setProperty('--portfolio-emphasis-line-height', `${stillWanna.lineHeight}`);
    const picked = COUNTER_STYLES[lineNumbers.style] ?? COUNTER_STYLES.plain;
    style.setProperty('--portfolio-counter-size-desktop-n', `${lineNumbers.size}`);
    style.setProperty('--portfolio-counter-weight', `${lineNumbers.weight}`);
    style.setProperty('--portfolio-counter-style', picked.style);
    style.setProperty('--portfolio-counter-features', picked.features);
    style.setProperty('--portfolio-counter-mono', picked.mono);
    document.documentElement.dataset.counterPlacement = lineNumbers.placement;
    style.setProperty('--portfolio-connect-font-size-n', `${footerLinks.size}`);
    style.setProperty('--portfolio-connect-weight', `${footerLinks.weight}`);
    style.setProperty('--portfolio-connect-tracking', `${footerLinks.letterSpacing}em`);
    style.setProperty('--portfolio-connect-line-height', `${footerLinks.lineHeight}`);
    style.setProperty('--portfolio-font-size-mobile', `${mobileText.size}px`);
    style.setProperty('--portfolio-weight-heading-mobile', `${mobileText.headingWeight}`);
    style.setProperty('--portfolio-tracking-mobile', `${mobileText.letterSpacing}em`);
    style.setProperty('--portfolio-line-height-mobile', `${mobileText.lineHeight}`);
  }, values);
  return null;
}

const PILL_SCHEMA = {
  align: {
    type: 'select',
    options: [
      { value: 'left', label: 'Left' },
      { value: 'center', label: 'Center' },
      { value: 'right', label: 'Right' },
    ],
    default: PILL_DEFAULTS.align,
  },
  height: [PILL_DEFAULTS.height, 20, 56, 1],
  paddingLeft: [PILL_DEFAULTS.paddingLeft, 0, 32, 1],
  paddingRight: [PILL_DEFAULTS.paddingRight, 0, 32, 1],
  radius: [PILL_DEFAULTS.radius, 0, 28, 1],
  fontSize: [PILL_DEFAULTS.fontSize, 9, 24, 0.5],
  weight: [PILL_DEFAULTS.weight, 400, 700, 5],
  uppercase: PILL_DEFAULTS.uppercase,
  tracking: [PILL_DEFAULTS.tracking, -0.05, 0.2, 0.005],
  iconFollowsText: PILL_DEFAULTS.iconFollowsText,
  iconStroke: [PILL_DEFAULTS.iconStroke, 0, 2.5, 0.05],
  customColors: PILL_DEFAULTS.customColors,
  lightText: { type: 'color', default: PILL_DEFAULTS.lightText },
  lightBackground: { type: 'color', default: PILL_DEFAULTS.lightBackground },
  darkText: { type: 'color', default: PILL_DEFAULTS.darkText },
  darkBackground: { type: 'color', default: PILL_DEFAULTS.darkBackground },
  hoverMix: [PILL_DEFAULTS.hoverMix, 0, 50, 1],
  pressMix: [PILL_DEFAULTS.pressMix, 0, 50, 1],
};

const PILL_ALIGN = { left: 'flex-start', center: 'center', right: 'flex-end' };
const THEME_PILL_TEXT = 'var(--portfolio-text)';
const THEME_PILL_BG = 'light-dark(oklch(92.3% 0.003 48.717), oklch(26.8% 0.007 34.298))';
const iconStrokeForWeight = (weight) => ((weight - 400) / 300) * 1.2;

export function PillDial() {
  const {
    align, height, paddingLeft, paddingRight, radius, fontSize, weight, uppercase, tracking,
    iconFollowsText, iconStroke, customColors, lightText, lightBackground, darkText, darkBackground, hoverMix, pressMix,
  } = useDialKit('Mobile button', PILL_SCHEMA, { persist: true });
  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--portfolio-pill-align', PILL_ALIGN[align] ?? 'flex-start');
    style.setProperty('--portfolio-pill-height', `${height}px`);
    style.setProperty('--portfolio-pill-padding-start', `${paddingLeft}px`);
    style.setProperty('--portfolio-pill-padding-end', `${paddingRight}px`);
    style.setProperty('--portfolio-pill-radius', `${radius}px`);
    style.setProperty('--portfolio-pill-font-size', `${fontSize}px`);
    style.setProperty('--portfolio-pill-weight', weight);
    style.setProperty('--portfolio-pill-transform', uppercase ? 'uppercase' : 'none');
    style.setProperty('--portfolio-pill-tracking', `${tracking}em`);
    const stroke = iconFollowsText ? iconStrokeForWeight(weight) : iconStroke;
    style.setProperty('--portfolio-pill-icon-stroke', `${stroke}px`);
    style.setProperty('--portfolio-pill-text-light', customColors ? lightText : THEME_PILL_TEXT);
    style.setProperty('--portfolio-pill-background-light', customColors ? lightBackground : THEME_PILL_BG);
    style.setProperty('--portfolio-pill-text-dark', customColors ? darkText : THEME_PILL_TEXT);
    style.setProperty('--portfolio-pill-background-dark', customColors ? darkBackground : THEME_PILL_BG);
    style.setProperty('--portfolio-pill-hover-mix', `${hoverMix}%`);
    style.setProperty('--portfolio-pill-press-mix', `${pressMix}%`);
  }, [align, height, paddingLeft, paddingRight, radius, fontSize, weight, uppercase, tracking, iconFollowsText, iconStroke, customColors, lightText, lightBackground, darkText, darkBackground, hoverMix, pressMix]);
  return null;
}

function buildLayoutSchema() {
  const type = legacyValues('dialkit:portfolio-type-v5');
  const page = legacyValues('dialkit:portfolio-page-padding-v4');
  return {
    position: {
      type: 'select',
      options: [
        { value: 'center', label: 'Block centered' },
        { value: 'flex-start', label: 'Block left' },
      ],
      default: pick(type.position, TYPE_DEFAULTS.position),
    },
    width: [pick(type.width, TYPE_DEFAULTS.width), 320, 1600, 10],
    top: [pick(page.top, PAGE_DEFAULTS.top), 0, 400, 4],
    sides: [pick(page.sides, PAGE_DEFAULTS.sides), 0, 400, 4],
    bottom: [pick(page.bottom, PAGE_DEFAULTS.bottom), 0, 400, 4],
    mobileTop: [pick(page.mobileTop, PAGE_DEFAULTS.mobileTop), 0, 120, 1],
    mobileSides: [pick(page.mobileSides, PAGE_DEFAULTS.mobileSides), 0, 80, 1],
    mobileBottom: [pick(page.mobileBottom, PAGE_DEFAULTS.mobileBottom), 0, 120, 1],
  };
}

export function PageDial() {
  const [schema] = useState(buildLayoutSchema);
  const { position, width, top, sides, bottom, mobileTop, mobileSides, mobileBottom } = useDialKit('Layout', schema, { id: 'portfolio-layout-v1', persist: { key: 'dialkit:portfolio-layout-v1' } });
  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--portfolio-content-position', position);
    style.setProperty('--portfolio-content-width-n', `${width}`);
    style.setProperty('--portfolio-page-padding-top-n', `${top}`);
    style.setProperty('--portfolio-page-padding-inline-n', `${sides}`);
    style.setProperty('--portfolio-page-padding-bottom-n', `${bottom}`);
    style.setProperty('--portfolio-page-padding-mobile-top', `${mobileTop}px`);
    style.setProperty('--portfolio-page-padding-mobile-inline', `${mobileSides}px`);
    style.setProperty('--portfolio-page-padding-mobile-bottom', `${mobileBottom}px`);
  }, [position, width, top, sides, bottom, mobileTop, mobileSides, mobileBottom]);
  return null;
}

const FOOTER_SCHEMA = {
  enabled: true,
  height: [PAGE_DEFAULTS.footerFade, 0, 400, 4],
  solidOffset: [0, -200, 200, 1],
  startOpacity: [0, 0, 100, 1],
  endOpacity: [100, 0, 100, 1],
  steps: [16, 2, 64, 1],
  pageColor: true,
  lightColor: { type: 'color', default: '#ffffff' },
  darkColor: { type: 'color', default: '#000000' },
  curve: { type: 'easing', duration: 0.3, ease: PAGE_DEFAULTS.footerEase },
  topEnabled: true,
  topHeight: [48, 0, 400, 4],
};

function bezierAt(ease, x) {
  const [x1, y1, x2, y2] = ease;
  const coord = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (coord(mid, x1, x2) < x) lo = mid;
    else hi = mid;
  }
  return coord((lo + hi) / 2, y1, y2);
}

function fadeGradient({ ease, steps, startOpacity, endOpacity }) {
  const stops = [];
  for (let i = 0; i <= steps; i++) {
    const x = i / steps;
    const y = Math.min(1, Math.max(0, bezierAt(ease, x)));
    const alpha = startOpacity + (endOpacity - startOpacity) * y;
    stops.push(`color-mix(in oklab, var(--portfolio-connect-fade-color) ${alpha.toFixed(1)}%, transparent) ${(x * 100).toFixed(2)}%`);
  }
  return `linear-gradient(to bottom, ${stops.join(', ')})`;
}

export function FooterDial() {
  const { enabled, height, topEnabled, topHeight, solidOffset, startOpacity, endOpacity, steps, pageColor, lightColor, darkColor, curve } = useDialKit('Gradients', FOOTER_SCHEMA, { id: 'portfolio-gradients-v1', persist: { key: 'dialkit:portfolio-gradients-v1' } });
  const ease = Array.isArray(curve?.ease) ? curve.ease : PAGE_DEFAULTS.footerEase;
  const [x1, y1, x2, y2] = ease;
  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--portfolio-connect-fade-n', `${height}`);
    style.setProperty('--portfolio-connect-solid-offset-n', `${solidOffset}`);
    style.setProperty('--portfolio-connect-fade-color-light', pageColor ? 'var(--portfolio-background)' : lightColor);
    style.setProperty('--portfolio-connect-fade-color-dark', pageColor ? 'var(--portfolio-background)' : darkColor);
    const gradient = fadeGradient({ ease: [x1, y1, x2, y2], steps, startOpacity, endOpacity });
    style.setProperty('--portfolio-connect-fade-image', enabled ? gradient : 'none');
    style.setProperty('--portfolio-top-fade-image', topEnabled ? gradient.replace('to bottom', 'to top') : 'none');
    style.setProperty('--portfolio-top-fade-n', `${topHeight}`);
    const solid = `color-mix(in oklab, var(--portfolio-connect-fade-color) ${endOpacity}%, transparent)`;
    style.setProperty('--portfolio-connect-solid-image', enabled ? `linear-gradient(${solid}, ${solid})` : 'none');
  }, [enabled, height, topEnabled, topHeight, solidOffset, startOpacity, endOpacity, steps, pageColor, lightColor, darkColor, x1, y1, x2, y2]);
  return null;
}
