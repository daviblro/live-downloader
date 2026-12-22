import type { ComponentProps } from "react";

/** Native checkbox that can also show the "some selected" state. */
export function Checkbox({
  indeterminate = false,
  ...props
}: Omit<ComponentProps<"input">, "type" | "ref"> & { indeterminate?: boolean }) {
  return (
    <input
      {...props}
      type="checkbox"
      ref={(input) => {
        if (input) input.indeterminate = indeterminate;
      }}
    />
  );
}
