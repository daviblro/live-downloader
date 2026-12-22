import { useState } from "react";

/** Number input that can be cleared while typing; reports NaN until it is valid again. */
export function NumberField({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number | "any";
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <div className="number-row">
      <label>
        {label}
        <input
          type="number"
          required
          min={min}
          max={max}
          step={step}
          value={text ?? String(value)}
          onChange={(event) => {
            setText(event.target.value);
            onChange(event.target.value === "" ? Number.NaN : Number(event.target.value));
          }}
          onBlur={() => !Number.isNaN(value) && setText(null)}
        />
      </label>
      <span>{unit}</span>
    </div>
  );
}
