// Ambient declarations so non-Deno editors don't choke on Deno globals and
// remote esm.sh imports. At runtime these are real — Deno provides
// `Deno.serve` and `Deno.env`, and esm.sh URLs resolve through Deno's loader.
// This file exists only to keep the IDE happy when the Deno LSP isn't active.

declare namespace Deno {
  interface Env {
    get(key: string): string | undefined;
  }
  const env: Env;

  function serve(handler: (req: Request) => Response | Promise<Response>): void;
}

declare module "https://esm.sh/@supabase/supabase-js@2" {
  export function createClient(url: string, key: string): any;
}

declare module "https://esm.sh/resend@4" {
  export class Resend {
    constructor(apiKey: string);
    emails: {
      send(payload: any): Promise<{ data: { id: string } | null; error: { message: string } | null }>;
    };
    domains: {
      list(): Promise<{ data: any; error: { message: string } | null }>;
    };
  }
}
