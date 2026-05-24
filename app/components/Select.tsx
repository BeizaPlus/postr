import { forwardRef, type ComponentProps } from "react";

export const Select = forwardRef<HTMLSelectElement, ComponentProps<"select">>(
  ({ className, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        className={`rounded-md border border-neutral-200 bg-white px-2 py-1 text-[13px] text-neutral-700 focus:outline-none ${className ?? ""}`}
        {...props}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = "Select";
