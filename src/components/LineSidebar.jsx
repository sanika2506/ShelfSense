import { useEffect, useRef } from 'react';
import './LineSidebar.css';

const motionQuery = '(width > 850px) and (prefers-reduced-motion: no-preference)';
const proximityRadius = 86;

// Adapted from the supplied React Bits LineSidebar. The route owns selection so
// browser history, deep links, and the workspace shortcuts share the same state.
export default function LineSidebar({ items, activeRoute }) {
  const frame = useRef(null);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function updateProximity({ currentTarget: list, clientY, pointerType }) {
    if (pointerType === 'touch' || !window.matchMedia(motionQuery).matches) return;

    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const amounts = Array.from(list.children, (row) => {
        const { top, height } = row.getBoundingClientRect();
        const distance = Math.abs(clientY - (top + height / 2));
        const amount = Math.max(0, 1 - distance / proximityRadius);
        return amount * amount * (3 - 2 * amount);
      });

      Array.from(list.children).forEach((row, index) => {
        row.style.setProperty('--line-proximity', amounts[index].toFixed(4));
      });
    });
  }

  function resetProximity({ currentTarget: list }) {
    cancelAnimationFrame(frame.current);
    for (const row of list.children) row.style.removeProperty('--line-proximity');
  }

  return <nav className="line-sidebar" aria-label="Workspace">
    <ul className="line-sidebar__list" onPointerMove={updateProximity}
      onPointerLeave={resetProximity} onPointerCancel={resetProximity}>
      {items.map(({ route, label, icon: Icon }) => <li className="line-sidebar__item" key={route}>
        <a className="line-sidebar__link" href={`#/${route}`} aria-current={activeRoute === route ? 'page' : undefined}>
          <span className="line-sidebar__marker" aria-hidden="true" />
          <span className="line-sidebar__label"><Icon size={19} aria-hidden="true" /><span>{label}</span></span>
        </a>
      </li>)}
    </ul>
  </nav>;
}
