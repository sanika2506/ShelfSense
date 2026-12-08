import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { createMistMask } from './fade/noiseMask.js';

function revealInViewport(element, threshold, reveal) {
  let observer;

  function stop() {
    observer.disconnect();
    window.removeEventListener('resize', observe);
  }

  function observe() {
    observer?.disconnect();
    // Offset the bottom edge to trigger when the element is inside the viewport.
    const inset = Math.round(window.innerHeight * threshold);
    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        stop();
        reveal();
      },
      { rootMargin: `0px 0px -${inset}px 0px` },
    );
    observer.observe(element);
  }

  observe();
  window.addEventListener('resize', observe);
  return stop;
}

export default function FadeContent({
  as: Element = 'div',
  children,
  duration = 1.2,
  threshold = 0.1,
  initialOpacity = 0.16,
  stagger = 0,
  trigger = 'scroll',
  ...props
}) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const element = ref.current;
    const targets = stagger > 0 && element.children.length ? Array.from(element.children) : [element];
    const masks = targets.map((target) => createMistMask(target, initialOpacity));
    const release = () => masks.splice(0).forEach((mask) => mask.remove());
    let stopObserving;

    const context = gsap.context(() => {
      const animation = gsap.to(
        masks.map((mask) => mask.state),
        {
          progress: 1,
          duration,
          stagger,
          ease: 'power2.out',
          paused: true,
          onUpdate: () => masks.forEach((mask) => mask.render()),
          onComplete: release,
        },
      );

      if (trigger === 'mount' || !('IntersectionObserver' in window)) {
        animation.play();
      } else {
        stopObserving = revealInViewport(element, threshold, () => animation.play());
      }
    }, element);

    return () => {
      stopObserving?.();
      context.revert();
      release();
    };
  }, [duration, initialOpacity, stagger, threshold, trigger]);

  return (
    <Element ref={ref} {...props}>
      {children}
    </Element>
  );
}
