'use client';

import { useLayoutEffect, useRef, useState } from 'react';

// Vertically centred on first paint (via auto margins in CSS), then the top
// offset is frozen so content revealed later grows downward instead of
// re-centring and nudging everything up on each click. The bottom margin
// leaves room for the newest line to be scrolled to the middle of the screen.
export default function CenterOnLoad({ className, children }) {
  const ref = useRef(null);
  const [top, setTop] = useState(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const padTop = parseFloat(getComputedStyle(el.parentElement).paddingTop);
    setTop(el.offsetTop - padTop);
  }, []);

  return (
    <div ref={ref} className={className} style={top === null ? undefined : { marginTop: top, marginBottom: '50svh' }}>
      {children}
    </div>
  );
}
