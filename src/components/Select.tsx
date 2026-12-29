import SelectLib from "react-select";
import { cn } from "../lib/utils";

export const selectStyles = {
  control: (base: Record<string, unknown>, state: { isFocused: boolean }) => ({
    ...base,
    minHeight: 42,
    height: "auto",
    padding: "6px 10px",
    cursor: "pointer",
    backgroundColor: "var(--brand-bg)",
    borderColor: state.isFocused
      ? "var(--brand-primary)"
      : "var(--brand-border)",
    borderRadius: 8,
    boxShadow: "none",
    "&:hover": { borderColor: "var(--brand-primary)" },
  }),
  valueContainer: (base: Record<string, unknown>) => ({
    ...base,
    padding: 0,
  }),
  singleValue: (base: Record<string, unknown>) => ({
    ...base,
    color: "var(--brand-text)",
    whiteSpace: "normal" as const,
    position: "relative" as const,
    transform: "none",
    top: "auto",
    maxWidth: "100%",
  }),
  input: (base: Record<string, unknown>) => ({
    ...base,
    color: "var(--brand-text)",
  }),
  placeholder: (base: Record<string, unknown>) => ({
    ...base,
    color: "var(--brand-text-muted)",
    whiteSpace: "normal" as const,
  }),
  menu: (base: Record<string, unknown>) => ({
    ...base,
    backgroundColor: "var(--brand-bg-soft)",
    border: "1px solid var(--brand-border)",
    borderRadius: 8,
    overflow: "hidden" as const,
    padding: 0,
  }),
  menuList: (base: Record<string, unknown>) => ({
    ...base,
    padding: 0,
  }),
  option: (
    base: Record<string, unknown>,
    state: { isFocused: boolean; isSelected: boolean },
  ) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "rgba(66, 184, 131, 0.15)"
      : state.isFocused
        ? "var(--brand-bg)"
        : "transparent",
    color: state.isSelected ? "var(--brand-primary)" : "var(--brand-text)",
    cursor: "pointer",
    whiteSpace: "normal" as const,
  }),
};

export const selectStylesMulti = {
  ...selectStyles,
  control: (base: Record<string, unknown>, state: { isFocused: boolean }) => ({
    ...selectStyles.control(base, state),
    minHeight: 42,
    height: "auto",
  }),
  valueContainer: (base: Record<string, unknown>) => ({
    ...base,
    padding: "4px 8px",
    flexWrap: "wrap" as const,
    maxHeight: "none",
    gap: 4,
  }),
  multiValue: (base: Record<string, unknown>) => ({
    ...base,
    backgroundColor: "var(--brand-code-bg)",
  }),
  multiValueLabel: (base: Record<string, unknown>) => ({
    ...base,
    color: "var(--brand-text)",
  }),
  multiValueRemove: (base: Record<string, unknown>) => ({
    ...base,
    color: "var(--brand-text-muted)",
    ":hover": {
      backgroundColor: "var(--brand-border)",
      color: "var(--brand-text)",
    },
  }),
  menuPortal: (base: Record<string, unknown>) => ({
    ...base,
    zIndex: 9999,
  }),
};

type Option = { value: string; label: string };

type SelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
  inputId?: string;
  isClearable?: boolean;
};

export function Select({
  value,
  onChange,
  options,
  placeholder,
  className,
  inputId,
  isClearable = true,
}: SelectProps) {
  const selected = options.find((o) => o.value === value) ?? null;

  return (
    <div className={cn("min-w-[18rem]", className)}>
      <SelectLib<Option>
        inputId={inputId}
        value={selected}
        onChange={(o) => onChange(o?.value ?? "")}
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.target instanceof HTMLElement && event.target.getAttribute("aria-expanded") === "true") {
            event.stopPropagation();
          }
        }}
        options={options}
        placeholder={placeholder}
        isClearable={isClearable}
        styles={selectStyles}
        classNamePrefix="gym-select"
      />
    </div>
  );
}
