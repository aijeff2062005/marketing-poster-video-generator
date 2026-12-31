import React, { useLayoutEffect, useRef } from 'react';

export interface AutoTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Maximum auto-expanded height in pixels before vertical scrolling kicks in. */
  maxHeight?: number;
}

export function AutoTextarea({
  maxHeight = 340,
  value,
  style,
  rows = 3,
  ...rest
}: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const lastWidthRef = useRef<number>(0);

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const borderOffset = Math.max(0, el.offsetHeight - el.clientHeight);
    const desired = el.scrollHeight + borderOffset;
    if (desired > maxHeight) {
      el.style.height = `${maxHeight}px`;
      el.style.overflowY = 'auto';
    } else {
      el.style.height = `${desired}px`;
      el.style.overflowY = 'hidden';
    }
  };

  useLayoutEffect(() => {
    resize();
  }, [value, maxHeight]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    lastWidthRef.current = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== lastWidthRef.current) {
        lastWidthRef.current = el.clientWidth;
        resize();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxHeight]);

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      style={{ resize: 'none', ...style }}
      {...rest}
    />
  );
}
