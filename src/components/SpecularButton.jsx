import './SpecularButton.css';

function moveShine(event) {
  if (event.pointerType === 'touch' || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  const button = event.currentTarget;
  const { left, top, width, height } = button.getBoundingClientRect();
  if (!width || !height) return;

  const x = (event.clientX - left) / width - 0.5;
  const y = (event.clientY - top) / height - 0.5;
  const scale = Math.max(Math.abs(x), Math.abs(y));
  if (scale === 0) return;

  button.style.setProperty('--specular-x', `${50 + 50 * x / scale}%`);
  button.style.setProperty('--specular-y', `${50 + 50 * y / scale}%`);
}

function resetShine({ currentTarget }) {
  currentTarget.style.removeProperty('--specular-x');
  currentTarget.style.removeProperty('--specular-y');
}

// Adapts the React Bits rim light to the existing surfaces and native controls.
export default function SpecularButton({ href, as: Element = href ? 'a' : 'button', type = 'button', className = '', ...props }) {
  return <Element {...props} href={href} type={Element === 'button' ? type : undefined}
    className={`specular-button ${className}`}
    onPointerMove={moveShine} onPointerLeave={resetShine} onPointerCancel={resetShine} />;
}
