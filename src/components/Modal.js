import { useEffect, useId, useRef } from 'react';
import Icon from './Icon';
import './Modal.css';

const FOCUSABLE = 'input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])';
// Modales abiertos: el scroll del fondo se libera al cerrar el último. Guardar y restaurar el valor
// anterior fallaba al cerrarse dos a la vez (formulario + confirmación): el de arriba volvía a bloquearlo.
let openModals = 0;

// Ventana modal accesible: cierra con Esc, con la ✕ o tocando fuera; bloquea el scroll del fondo;
// lleva el foco al primer campo y al cerrar lo devuelve al botón que la abrió.
// El contenido usa .c-modal__body (con scroll) y .c-modal__foot (acciones fijas abajo).
// size: 'md' (formularios) | 'sm' (confirmaciones). Puede abrirse una encima de otra (confirmar un
// formulario): Esc cierra solo la de arriba.
export default function Modal({ title, subtitle, icon, size = 'md', onClose, children }) {
  const panel = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement;
    openModals += 1;
    document.body.style.overflow = 'hidden';
    // El primer elemento es la ✕; se enfoca el primer campo del contenido.
    const focusables = panel.current.querySelectorAll(FOCUSABLE);
    (focusables[1] ?? focusables[0])?.focus();
    const isTop = () => [...document.querySelectorAll('.c-modal')].pop() === panel.current?.parentNode;
    const onKey = (e) => e.key === 'Escape' && isTop() && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      openModals -= 1;
      if (!openModals) document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="c-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className={`c-modal__panel c-modal__panel--${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="c-modal__head">
          {icon && <span className="c-modal__icon"><Icon name={icon} size={20} /></span>}
          <div className="c-modal__heading">
            <h2 id={titleId} className="c-modal__title">{title}</h2>
            {subtitle && <p className="c-modal__subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="c-modal__close" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" size={16} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
