import { useEffect, useRef, useState } from 'react';
import { FiCheck, FiChevronDown } from 'react-icons/fi';

export default function CustomSelect({
  label,
  value,
  options,
  onChange,
  menuId,
  activeMenu,
  setActiveMenu,
  className = '',
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const rootRef = useRef(null);
  const coordinated = typeof setActiveMenu === 'function';
  const open = coordinated ? activeMenu === menuId : localOpen;

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        if (coordinated) setActiveMenu('');
        else setLocalOpen(false);
      }
    };
    const keydown = (event) => {
      if (event.key === 'Escape') {
        if (coordinated) setActiveMenu('');
        else setLocalOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', keydown);
    };
  }, [coordinated, open, setActiveMenu]);

  const toggle = () => {
    if (coordinated) setActiveMenu(open ? '' : menuId);
    else setLocalOpen((current) => !current);
  };

  const close = () => {
    if (coordinated) setActiveMenu('');
    else setLocalOpen(false);
  };

  return (
    <div className={`admin-custom-select ${className}`} ref={rootRef}>
      <span>{label}</span>
      <button type="button" className="admin-custom-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={toggle}>
        <span>{value}</span><FiChevronDown className={open ? 'open' : ''} />
      </button>
      {open && (
        <div className="admin-custom-menu" role="listbox" aria-label={label}>
          {options.map((option) => (
            <button key={option} type="button" role="option" aria-selected={option === value} className={option === value ? 'active' : ''} onClick={() => { onChange(option); close(); }}>
              <span>{option}</span>{option === value && <FiCheck />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
