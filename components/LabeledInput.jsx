export default function LabeledInput({
  label,
  value,
  onChange,
  className = '',
  inputClassName = '',
  ...props
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label className="mb-0.5 block font-['DM_Mono'] text-[8px] uppercase tracking-[.1em] text-[#65645e]">
        {label}
      </label>
      <input
        value={value}
        onChange={onChange}
        className={`flex h-[43px] w-full cursor-pointer items-center justify-between border border-[rgba(32,32,30,.22)] bg-white px-[11px] text-[12px] outline-0 ${inputClassName}`}
        {...props}
      />
    </div>
  );
}
