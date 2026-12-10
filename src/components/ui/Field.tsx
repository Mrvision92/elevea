import { Children, Fragment, isValidElement, type ComponentProps, type ReactNode } from "react";
import { Picker, type PickerOption } from "./Picker";
import { cn } from "@/lib/cn";

export const inputClass =
  "block w-full rounded-[var(--radius-field)] border border-transparent bg-canvas px-4 h-12 text-base text-ink placeholder:text-faint transition-[background-color,border-color,box-shadow] duration-200 hover:bg-surface-2 focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand/15 disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-soft/50";

export function Label({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-semibold text-ink">
      <span>{children}</span>
      {hint ? <span className="text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  description,
  className,
  ...props
}: ComponentProps<"input"> & { id: string; label: ReactNode; hint?: ReactNode; error?: string; description?: ReactNode }) {
  const describedBy = [description ? `${id}-desc` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={inputClass} {...props} />
      {description ? (
        <p id={`${id}-desc`} className="mt-1.5 text-sm text-muted">
          {description}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextArea({
  id,
  label,
  hint,
  error,
  className,
  ...props
}: ComponentProps<"textarea"> & { id: string; label: ReactNode; hint?: ReactNode; error?: string }) {
  return (
    <div className={className}>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        className={cn(inputClass, "h-auto min-h-24 py-2.5 leading-relaxed")}
        {...props}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type OptionProps = { value?: string | number; children?: ReactNode; disabled?: boolean; label?: string };

/** Texte brut d'un contenu React (chaînes, nombres, tableaux, éléments). */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** <option> et <optgroup> enfants → liste d'options. « Libellé · précision » est séparé en deux. */
function collectOptions(children: ReactNode, group?: string, out: PickerOption[] = []): PickerOption[] {
  Children.forEach(children, (child) => {
    if (!isValidElement<OptionProps>(child)) return;
    if (child.type === Fragment) collectOptions(child.props.children, group, out);
    else if (child.type === "optgroup") collectOptions(child.props.children, child.props.label, out);
    else if (child.type === "option") {
      const text = textOf(child.props.children).replace(/\s+/g, " ").trim();
      const cut = text.lastIndexOf(" · ");
      out.push({
        value: String(child.props.value ?? text),
        label: cut > 0 ? text.slice(0, cut) : text,
        meta: cut > 0 ? text.slice(cut + 3) : undefined,
        group,
        disabled: child.props.disabled,
      });
    }
  });
  return out;
}

/**
 * Liste déroulante. Même interface qu'un <select> (enfants <option>/<optgroup>, name,
 * defaultValue, value + onChange), rendue par <Picker> : recherche, groupes, feuille mobile.
 */
export function Select({
  id,
  label,
  hint,
  className,
  children,
  name,
  value,
  defaultValue,
  onChange,
  required,
  disabled,
  form,
  searchable,
  hideLabel,
  linkedTo,
  "aria-invalid": ariaInvalid,
  "aria-describedby": describedBy,
}: Omit<ComponentProps<"select">, "onChange"> & {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  searchable?: boolean;
  hideLabel?: boolean;
  linkedTo?: { name: string; initial: string; groups: Record<string, string> };
  onChange?: (e: { target: { value: string; name?: string }; currentTarget: { value: string; name?: string } }) => void;
}) {
  const options = collectOptions(children);
  return (
    <Picker
      id={id}
      name={name}
      label={label}
      hint={hint}
      className={className}
      options={options}
      value={value === undefined ? undefined : String(value)}
      defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
      onValueChange={onChange ? (v) => onChange({ target: { value: v, name }, currentTarget: { value: v, name } }) : undefined}
      required={required}
      disabled={disabled}
      form={form}
      searchable={searchable}
      hideLabel={hideLabel}
      linkedTo={linkedTo}
      invalid={ariaInvalid === true || ariaInvalid === "true"}
      describedBy={describedBy}
    />
  );
}
