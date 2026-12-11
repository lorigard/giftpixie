import { useEffect, useRef, type FormEvent, type ReactNode } from "react";

/** A pop-up panel: slides up from the bottom on phones, centered on bigger screens. */
export function Sheet({ title, children, onClose, onSave, onDelete, saveLabel = "Save", cancelLabel }: {
  title: ReactNode;
  children: ReactNode;
  onClose: () => void;
  onSave?: () => boolean | void; // return false to keep it open
  onDelete?: () => void;
  saveLabel?: string;
  cancelLabel?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const first = ref.current?.querySelector<HTMLInputElement>("input:not([type=checkbox])");
    if (first && matchMedia("(min-width:640px)").matches) first.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);
  const submit = (e: FormEvent) => { e.preventDefault(); if (onSave && onSave() !== false) onClose(); };
  return (
    <div className="veil" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="sheet" ref={ref} onSubmit={submit} role="dialog" aria-modal="true">
        <h3>{title}</h3>
        {children}
        <div className="acts">
          <span>{onDelete && <button type="button" className="btn del" onClick={onDelete}>Delete</button>}</span>
          <span>
            <button type="button" className="btn" onClick={onClose}>{cancelLabel ?? (onSave ? "Cancel" : "Close")}</button>
            {onSave && <button className="btn pri">{saveLabel}</button>}
          </span>
        </div>
      </form>
    </div>
  );
}

export function Field({ id, label, value, onChange, ...rest }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id">) {
  return (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      <input id={id} value={value} onChange={e => onChange(e.target.value)} {...rest} />
    </div>
  );
}
