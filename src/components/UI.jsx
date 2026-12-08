import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, CircleAlert, PackageOpen, X } from 'lucide-react';
import SpecularButton from './SpecularButton.jsx';

export function Button({ variant = 'primary', className = '', children, type = 'button', ...props }) {
  return (
    <SpecularButton type={type} className={`button ${variant} ${className}`} {...props}>
      {children}
    </SpecularButton>
  );
}

export function IconButton({ label, className = '', children, ...props }) {
  return (
    <SpecularButton className={`icon-button ${className}`} title={label} aria-label={label} {...props}>
      {children}
    </SpecularButton>
  );
}

export function TableRegion({ label, children }) {
  return (
    <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}

export function PageHeader({ label, title, description, actions }) {
  return (
    <header className="page-heading">
      <div>
        {label && <p className="eyebrow">{label}</p>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function PanelHeader({ title, description, action }) {
  return (
    <header className="panel-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function Empty({ title, detail, children }) {
  return (
    <div className="empty">
      <PackageOpen size={25} />
      <strong>{title}</strong>
      <p>{detail}</p>
      {children}
    </div>
  );
}

export function Message({ children, kind = 'error' }) {
  if (!children) return null;
  const Icon = kind === 'success' ? Check : CircleAlert;
  return (
    <div className={`message ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon size={17} />
      <span>{children}</span>
    </div>
  );
}

export function RiskBadge({ level, expired }) {
  const labels = { red: 'High risk', amber: 'Watch', green: 'On track' };
  return (
    <span className={`risk-badge ${level}`}>
      <span />
      {expired ? 'Expired' : labels[level]}
    </span>
  );
}

export function TextLink({ to, children }) {
  return (
    <a className="text-link" href={`#/${to}`}>
      {children}
      <ChevronRight size={15} />
    </a>
  );
}

export function Dialog({ title, description, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="dialog-content">
        <header>
          <div>
            <h2 id="dialog-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <IconButton label="Close dialog" onClick={close}>
            <X size={20} />
          </IconButton>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function EditForm({ onSave, onClose, submit = 'Save changes', hideCancel = false, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await onSave(form);
      onClose();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="edit-form" onSubmit={handleSubmit}>
      {children}
      <Message>{error}</Message>
      <footer className="form-actions">
        {!hideCancel && (
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : submit}
        </Button>
      </footer>
    </form>
  );
}
