// Request signing for the email provider and the Supabase Auth email hook.
import { Webhook } from "npm:standardwebhooks@1.0.0";
export const authHeader = (key: string) => ({ Authorization: `Bearer ${key}` });
export const verifyHook = (secret: string, raw: string, headers: Record<string, string>) => new Webhook(secret.replace(/^v1,whsec_/, "")).verify(raw, headers);
