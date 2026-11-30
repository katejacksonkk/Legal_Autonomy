/**
 * Feature flags (spec §3): one place to flip. Values come from wrangler.toml
 * [vars] so a flip is a config change, not a logic change.
 */
export interface Flags {
  payments: boolean;
  signature: boolean;
  schemes: { SEIS: boolean; EIS: boolean };
}

export interface FlagEnv {
  FLAG_PAYMENTS?: string;
  FLAG_SIGNATURE?: string;
  FLAG_SCHEME_SEIS?: string;
  FLAG_SCHEME_EIS?: string;
}

const on = (v: string | undefined, fallback: boolean) =>
  v === undefined ? fallback : ["1", "true", "on", "yes"].includes(v.toLowerCase());

export function readFlags(env: FlagEnv): Flags {
  return {
    payments: on(env.FLAG_PAYMENTS, false),
    signature: on(env.FLAG_SIGNATURE, true),
    schemes: { SEIS: on(env.FLAG_SCHEME_SEIS, true), EIS: on(env.FLAG_SCHEME_EIS, true) },
  };
}
