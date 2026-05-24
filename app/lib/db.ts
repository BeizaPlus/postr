// Data-access layer. Today: backed by the Zustand store (localStorage).
// Tomorrow: each function is replaced by a Supabase query with the same
// signature. Keeping the seam narrow on purpose.
//
// Naming mirrors the Supabase tables, not the in-memory store, so the swap
// is mechanical:
//   listProjects()        -> supabase.from('projects').select('*')
//   createEmail(input)    -> supabase.from('emails').insert(input)
//   sendEmailNow(emailId) -> supabase.functions.invoke('send-email', { body: { email_id }})

import type { Email, Project, Sender, Template } from "./types";

export interface DbAdapter {
  listProjects(): Promise<Project[]>;
  listSenders(projectId: string): Promise<Sender[]>;
  listTemplates(projectId: string): Promise<Template[]>;
  listEmails(projectId: string): Promise<Email[]>;

  insertEmail(input: Omit<Email, "id" | "createdAt" | "updatedAt">): Promise<Email>;
  updateEmail(id: string, patch: Partial<Email>): Promise<void>;
  deleteEmail(id: string): Promise<void>;

  sendEmailNow(id: string): Promise<void>;
}

// Stub: real impl will live in `db.supabase.ts` and be selected by
// `isSupabaseConfigured`. Today the store talks to itself; this file is the
// contract we're targeting.
export const todoSupabase: DbAdapter = {
  async listProjects() {
    throw new Error("supabase adapter not wired yet");
  },
  async listSenders() {
    throw new Error("supabase adapter not wired yet");
  },
  async listTemplates() {
    throw new Error("supabase adapter not wired yet");
  },
  async listEmails() {
    throw new Error("supabase adapter not wired yet");
  },
  async insertEmail() {
    throw new Error("supabase adapter not wired yet");
  },
  async updateEmail() {
    throw new Error("supabase adapter not wired yet");
  },
  async deleteEmail() {
    throw new Error("supabase adapter not wired yet");
  },
  async sendEmailNow() {
    throw new Error("supabase adapter not wired yet");
  },
};
