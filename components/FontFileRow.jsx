import { FiX } from 'react-icons/fi';
import CustomSelect from './CustomSelect';
import LabeledInput from './LabeledInput';

export default function FontFileRow({
  item,
  index,
  active = false,
  onSelect,
  onUpdate,
  onRemove,
  activeMenu,
  setActiveMenu,
  showFamilyFields = false,
  onFamilyChange,
  onClassificationChange,
}) {
  const fileName = item.fileName || item.file?.name || 'Font file';
  return (
    <div
      className={`grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 border-b border-[rgba(32,32,30,.22)] p-3 last:border-b-0 ${active ? 'bg-[#eef2d7] shadow-[inset_3px_0_#e7ff5f]' : ''} ${item.remove ? 'bg-[#eee2dc] opacity-45' : ''}`}
      onClick={onSelect}
    >
      <div className="min-w-0">
        {showFamilyFields ? (
          <>
            <div className="mb-3 min-w-0">
              <span className="mb-1 block font-['DM_Mono'] text-[8px] uppercase tracking-[.1em] text-[#77756e]">Font file</span>
              <strong className="block truncate text-[10px]" title={fileName}>{fileName}</strong>
            </div>
            <LabeledInput label="Family" value={item.familyName} onChange={(event) => onFamilyChange?.(event.target.value)} />
          </>
        ) : (
          <strong className="block truncate text-[10px]">{fileName}</strong>
        )}
      </div>
      <button
        type="button"
        className={item.remove ? 'h-7 text-[8px] text-red-800 underline underline-offset-2' : 'grid h-7 w-7 place-items-center text-red-700 hover:text-red-900'}
        onClick={(event) => { event.stopPropagation(); onRemove(); }}
        aria-label={item.remove ? `Undo removing ${fileName}` : `Remove ${fileName}`}
      >
        {item.remove ? 'Undo' : <FiX className="h-[14px] w-[14px]" />}
      </button>
      <div className={`col-span-2 grid gap-3 max-sm:grid-cols-1 ${showFamilyFields ? 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)_minmax(120px,.65fr)]'}`} onClick={(event) => event.stopPropagation()}>
        {showFamilyFields && <CustomSelect menuId={`${item.key}-classification`} activeMenu={activeMenu} setActiveMenu={setActiveMenu} label="Classification" value={item.classification} options={['Display','Serif','Sans serif','Slab serif','Script','Handwritten','Monospace']} onChange={onClassificationChange} />}
        <LabeledInput label="Style" value={item.style} onChange={(event) => onUpdate({ style: event.target.value })} />
        <CustomSelect
          menuId={`${item.key}-format`}
          activeMenu={activeMenu}
          setActiveMenu={setActiveMenu}
          label="Format"
          value={item.format}
          options={['OTF', 'TTF']}
          onChange={(format) => onUpdate({ format })}
        />
      </div>
    </div>
  );
}
