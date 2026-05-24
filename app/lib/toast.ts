import { sileo } from "sileo";
import type { SileoOptions } from "sileo";

const DEFAULTS: Partial<SileoOptions> = {
  duration: 4000,
  roundness: 12,
  fill: "#171717",
  styles: {
    title: "text-[13px] font-semibold text-white tracking-tight",
    description: "text-[12px] text-white/70",
    badge: "bg-white/15!",
  },
};

export const toast = {
  success(opts: SileoOptions) {
    return sileo.success({ ...DEFAULTS, ...opts });
  },
  error(opts: SileoOptions) {
    return sileo.error({ ...DEFAULTS, ...opts });
  },
  warning(opts: SileoOptions) {
    return sileo.warning({ ...DEFAULTS, ...opts });
  },
  info(opts: SileoOptions) {
    return sileo.info({ ...DEFAULTS, ...opts });
  },
  action(opts: SileoOptions) {
    return sileo.action({ ...DEFAULTS, ...opts });
  },
  promise<T>(promise: Promise<T> | (() => Promise<T>), opts: {
    loading: SileoOptions;
    success: SileoOptions | ((data: T) => SileoOptions);
    error: SileoOptions | ((err: unknown) => SileoOptions);
    position?: string;
  }) {
    return sileo.promise(promise, opts as any);
  },
  dismiss(id: string) {
    sileo.dismiss(id);
  },
  clear(position?: string) {
    sileo.clear(position as any);
  },
};
