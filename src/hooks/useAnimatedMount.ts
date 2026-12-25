import { useEffect, useState } from 'react';

/**
 * Keeps a modal/popover mounted long enough for its exit transition to finish,
 * and triggers entrance on the next animation frame so CSS transitions always run.
 */
export function useAnimatedMount(open: boolean, durationMs = 240) {
  const [shouldRender, setShouldRender] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    if (open) {
      setShouldRender(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, durationMs]);

  return { shouldRender, visible };
}
