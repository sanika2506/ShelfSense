import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { clamp01 } from './noiseMask.js';

gsap.registerPlugin(ScrollTrigger);

export function bindFadeScroll({ el, scroller, tl, threshold, scrub, exit, once, replaying, scrubbing }) {
  let follow;
  const measure = () => {
    const view = scroller ? scroller.getBoundingClientRect() : { top: 0, height: window.innerHeight };
    const scrolled = scroller ? scroller.scrollTop : window.scrollY;
    const box = el.getBoundingClientRect();
    return {
      height: view.height,
      scrolled,
      limit: scroller
        ? scroller.scrollHeight - scroller.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight,
      top: box.top - view.top + scrolled,
      bottom: box.bottom - view.top + scrolled,
    };
  };

  if (scrubbing) {
    const smoothing = scrub === true ? 0 : Math.max(Number(scrub) || 0, 0);
    const update = () => {
      const { height, scrolled, limit, top, bottom } = measure();
      const zone = height * Math.min(Math.max((1 - 2 * threshold) * 0.4, 0.05), 0.4);
      const revealed = Math.min(top - height * (1 - threshold) + zone, limit);
      let visible = clamp01((scrolled - revealed) / zone + 1);
      if (exit) {
        const outStart = Math.max(bottom - height * threshold - zone, 0);
        const outEnd = Math.max(bottom - height * threshold, outStart + zone / 2);
        visible = Math.min(visible, 1 - clamp01((scrolled - outStart) / (outEnd - outStart)));
      }
      visible = Math.round(visible * 1000) / 1000;
      if (smoothing > 0) {
        follow = gsap.to(tl, { progress: visible, duration: smoothing, ease: 'power3.out', overwrite: true });
      } else {
        tl.progress(visible);
      }
    };
    ScrollTrigger.create({
      trigger: el,
      scroller,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: update,
      onRefresh: update,
    });
    update();
    return () => follow?.kill();
  }

  ScrollTrigger.create({
    trigger: el,
    scroller,
    start: () => {
      const { height, limit, top } = measure();
      const start = top - height * (1 - threshold);
      return start > limit ? limit - 1 : start;
    },
    end: exit ? `bottom ${threshold * 100}%` : undefined,
    once: !replaying,
    onEnter: () => tl.play(),
    onLeave: exit ? () => tl.reverse() : undefined,
    onEnterBack: exit ? () => tl.play() : undefined,
    onLeaveBack: once ? undefined : () => tl.reverse(),
  });
}
