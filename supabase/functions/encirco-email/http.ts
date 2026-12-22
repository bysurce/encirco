// Credentials and request signing: the service key, the Vault secret names, the email provider's auth header
// and the Supabase Auth email hook check.
import { Webhook } from "npm:standardwebhooks@1.0.0";
export const serviceKey = () => Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
export const MAIL_KEY = "enc_delivrie_api_key";
export const MAIL_KEY_MISSING = "Delivrie API key missing: add the enc_delivrie_api_key secret to Vault";
export const HOOK_KEY = "enc_auth_hook_secret";
export const authHeader = (key: string) => ({ Authorization: `Bearer ${key}` });
export const verifyHook = (secret: string, raw: string, headers: Record<string, string>) => new Webhook(secret.replace(/^v1,whsec_/, "")).verify(raw, headers);
