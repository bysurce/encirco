// enc-og: link previews for public booking pages (<slug>.encir.co and encir.co/b/<slug>).
//
// GET ?slug=<slug>[&ev=<event>]&format=meta → { title, desc, image, url }  (used by the Cloudflare Worker
//     encirco-booking-pages to put the page's own <title> and og:/twitter: tags into the HTML, so WhatsApp,
//     iMessage, X, Slack and LinkedIn show them; they don't run the page's JavaScript)
// GET ?slug=<slug>[&ev=<event>][&v=<version>]            → 1200×630 PNG in the Encirco thumbnail style
//     (Figma "THumbnail" on the Favicon page): the business's own background with its booking card on top,
//     a white band below with the headline and "Made with encirco".
// Public data only (enc_booking_public, the same RPC the booking page uses). verify_jwt is off.
import React from "https://esm.sh/react@18.2.0";
import { ImageResponse } from "https://deno.land/x/og_edge@0.0.6/mod.ts";

const h = React.createElement;
const SB = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SITE = "https://encir.co";
const SELF = `${SB}/functions/v1/enc-og`;
const GRAD: Record<string, string> = {
  peach: "linear-gradient(135deg,#ffdbc2 0%,#fab8a8 50%,#edd4ed 100%)",
  sage: "linear-gradient(127deg,#dbe8d6 0%,#b8d1ba 60%,#f2edd9 100%)",
  dusk: "linear-gradient(143deg,#1f1a29 0%,#542e45 60%,#c7735c 100%)",
};
const WORDMARK = "M85.5702 22.3753C86.835 22.0878 88.0044 21.1627 88.6365 19.9502L88.7946 19.6461L87.8518 19.6324L86.909 19.6187L86.5714 19.9365C86.3858 20.1114 86.0928 20.3289 85.921 20.4201C85.5378 20.6234 84.9219 20.7871 84.5417 20.7861C83.5228 20.7831 82.5268 20.1717 82.0609 19.2634C81.7122 18.5826 81.2904 18.6576 85.4714 18.6576H89.0922L89.1282 18.3692C89.2199 17.6352 89.0329 16.5925 88.6862 15.9051C88.0459 14.6353 86.984 13.7984 85.5763 13.4547C85.0491 13.326 84.0257 13.3377 83.5091 13.4781C83.0545 13.6018 82.3742 13.9089 82.0194 14.1507C81.3817 14.5851 80.748 15.3465 80.4028 16.0932C79.9106 17.1597 79.8675 18.3915 80.2842 19.5194C80.8565 21.07 82.2966 22.2303 83.9319 22.4584C84.3516 22.5167 85.1196 22.4782 85.5702 22.3753ZM105.599 22.3742C106.667 22.1319 107.744 21.4005 108.345 20.5078C108.562 20.1859 108.869 19.6086 108.869 19.5209C108.869 19.4869 108.543 19.4687 107.941 19.4687H107.015L106.85 19.6831C106.201 20.5281 104.997 20.9539 103.954 20.7081C102.447 20.3527 101.479 18.868 101.792 17.3904C101.909 16.8353 102.141 16.4125 102.558 15.9959C103.148 15.4058 103.745 15.1595 104.583 15.1605C105.11 15.1615 105.47 15.2441 105.904 15.4646C106.279 15.6547 106.782 16.0947 106.976 16.4014L107.12 16.63H108.048H108.977L108.942 16.519C108.922 16.4577 108.844 16.2696 108.768 16.1008C108.168 14.7615 106.976 13.7842 105.543 13.4563C104.975 13.3265 104.061 13.3377 103.521 13.4816C101.566 14.0017 100.131 15.7277 100.013 17.6996C99.9227 19.2117 100.572 20.5991 101.823 21.5698C102.409 22.025 103.232 22.3661 103.963 22.4574C104.426 22.5152 105.136 22.4787 105.599 22.3742ZM124.229 22.4564C124.772 22.3889 125.466 22.1593 125.933 21.8937C126.499 21.5713 127.019 21.0857 127.797 20.153C128.192 19.679 128.541 19.2913 128.571 19.2913C128.601 19.2913 128.91 19.6334 129.257 20.0516C130.178 21.1622 130.625 21.5698 131.336 21.9495C132.95 22.8112 134.947 22.6252 136.369 21.4806C136.899 21.0538 137.304 20.5377 137.607 19.9046C137.993 19.0976 138.041 18.872 138.037 17.8973C138.034 17.1232 138.023 17.0289 137.892 16.63C137.559 15.6192 137.042 14.8736 136.267 14.2851C135.44 13.658 134.561 13.3635 133.53 13.3681C132.806 13.3716 132.294 13.4857 131.652 13.7868C130.755 14.2065 130.243 14.6581 129.146 15.9964C128.825 16.3867 128.289 17.0254 127.954 17.4157C127.618 17.806 127.057 18.4675 126.706 18.8857C125.737 20.0389 125.328 20.377 124.583 20.6406C124.096 20.813 123.276 20.8054 122.796 20.6244C122.297 20.4358 121.923 20.193 121.6 19.8468C121.244 19.4661 121.061 19.1331 120.932 18.6277C120.759 17.9505 120.818 17.4157 121.143 16.7395C121.617 15.7525 122.573 15.159 123.688 15.1605C124.22 15.1615 124.568 15.2411 125.029 15.4682C125.365 15.6334 125.948 16.1408 126.16 16.4521C126.227 16.5494 126.319 16.6295 126.365 16.6295C126.478 16.63 127.509 16.1079 127.696 15.9558L127.844 15.8352L127.569 15.4347C126.866 14.4093 125.879 13.7265 124.709 13.4563C124.186 13.3356 123.231 13.3341 122.741 13.4537C120.321 14.0443 118.724 16.4642 119.207 18.8097C119.627 20.849 121.205 22.2754 123.265 22.4766C123.631 22.5121 123.811 22.5086 124.229 22.4564ZM92.2421 19.821C92.2421 17.0893 92.2593 16.8931 92.5427 16.4019C93.2417 15.1889 94.7503 14.7859 95.8543 15.5173C96.1701 15.7262 96.5599 16.1601 96.6998 16.4577C96.9366 16.9605 96.9543 17.2008 96.9553 19.8362L96.9563 22.3073H97.7947H98.6332L98.6185 19.456L98.6038 16.6047L98.4649 16.1956C98.2773 15.6415 97.884 15.0033 97.4739 14.5862C95.9613 13.0477 93.4805 13.0183 91.9005 14.5192C91.2506 15.1362 90.8745 15.7576 90.6732 16.5443C90.5784 16.9139 90.5719 17.1121 90.5693 19.5097C90.5678 20.923 90.5673 22.1304 90.5678 22.1933C90.5693 22.3068 90.5724 22.3073 91.4057 22.3073H92.2421V19.821ZM112.101 17.9099L112.113 13.5379H111.252H110.389V17.9236V22.3099L111.238 22.2957L112.087 22.282L112.101 17.9099ZM115.661 19.5929L115.686 16.9032L115.878 16.517C116.287 15.6892 116.966 15.2451 117.93 15.1752L118.348 15.1448V14.2835V13.4223L117.803 13.4512C117.128 13.4867 116.778 13.5764 116.193 13.8643C115.261 14.3236 114.599 15.049 114.211 16.0349C113.961 16.669 113.938 16.9955 113.938 19.7556V22.3099L114.787 22.2957L115.636 22.282L115.661 19.5929ZM111.622 11.8109C111.869 11.7419 112.204 11.4413 112.322 11.1808C112.445 10.9126 112.444 10.4346 112.321 10.1639C112.039 9.54144 111.238 9.30776 110.644 9.67476C109.84 10.1715 109.939 11.4114 110.813 11.7916C111.006 11.8757 111.359 11.8838 111.622 11.8109ZM81.8506 17.1318C81.8506 17.073 81.9306 16.8728 82.028 16.6868C82.5374 15.7176 83.463 15.1585 84.5524 15.161C85.1328 15.1625 85.3735 15.2168 85.8551 15.453C86.4999 15.7698 87.1548 16.5028 87.3474 17.1242L87.3824 17.2383H84.6167H81.8506V17.1318ZM132.904 20.7091C132.494 20.6199 131.939 20.3446 131.559 20.042C131.286 19.8255 129.776 18.1603 129.717 18.0113C129.694 17.954 130.273 17.2287 130.94 16.4789C131.749 15.569 132.559 15.16 133.551 15.16C134.368 15.16 134.964 15.4043 135.531 15.971C135.953 16.3918 136.163 16.7532 136.299 17.2905C136.804 19.2897 134.953 21.1536 132.904 20.7091Z";

type Page = { title: string; slug: string; about?: string | null; logo?: string | null; rc?: string | null; bg?: { kind?: string; value?: string; dim?: number } | null };
type Ev = { slug: string; title: string; description?: string | null; duration: number; price: number; locations?: { kind: string }[] };

const cors = { "access-control-allow-origin": "*" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", "cache-control": "public, max-age=300", ...cors } });
const clean = (s: unknown, n: number) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };
const initials = (n: string) => n.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const len = (m: number) => (m % 60 === 0 && m >= 60 ? `${m / 60} hour${m === 60 ? "" : "s"}` : m > 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`);
const ngn = (p: number) => `₦${Math.round(p).toLocaleString("en-NG")}`;
const price = (p: number) => (Number(p) > 0 ? ngn(Number(p)) : "Free");
const PLACE: Record<string, string> = { meet: "Google Meet", zoom: "Zoom", whatsapp: "WhatsApp call", phone: "Phone call", in_person: "In person" };
async function hash(s: string) { const d = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)); return [...new Uint8Array(d)].slice(0, 5).map((b) => b.toString(16).padStart(2, "0")).join(""); }

async function load(slug: string) {
  const r = await fetch(`${SB}/rest/v1/rpc/enc_booking_public`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${ANON}`, "content-type": "application/json" }, body: JSON.stringify({ p_slug: slug }) });
  if (!r.ok) return null;
  const d = await r.json();
  return d && d.page ? (d as { page: Page; events: Ev[] }) : null;
}

function meta(page: Page, ev: Ev | null) {
  const name = clean(page.title, 60);
  if (ev) return {
    title: `${clean(ev.title, 70)} · ${name}`,
    desc: clean(ev.description, 180) || `${len(ev.duration)}${Number(ev.price) > 0 ? `, ${ngn(Number(ev.price))}` : ""}. Pick a time that suits you and book it in seconds.`,
    head: / with /i.test(ev.title) || ev.title.toLowerCase().includes(page.title.toLowerCase()) ? `${clean(ev.title, 60)}.` : `${clean(ev.title, 48)} with ${clean(page.title, 32)}.`,
  };
  return {
    title: `Book ${name}`,
    desc: clean(page.about, 180) || `Pick a time that suits you and book ${name} in seconds.`,
    head: `Book a time with ${clean(page.title, 40)}.`,
  };
}

const fontCache: Record<string, ArrayBuffer> = {};
async function font(n: string) { return fontCache[n] ??= await (await fetch(`${SITE}/fonts/${n}`)).arrayBuffer(); }

function background(bg: Page["bg"]) {
  const b = bg || {}, dim = Math.max(0, Math.min(80, Number(b.dim ?? 20))) / 100;
  if (b.kind === "photo" && b.value && b.value !== "plain" && /^[a-z-]+$/.test(b.value)) return { img: `${SITE}/assets/book/${b.value}.jpg`, dim };
  if (b.kind === "upload" && /^https:\/\//.test(b.value || "")) return { img: b.value!, dim };
  if (b.kind === "gradient" && GRAD[b.value || ""]) return { css: GRAD[b.value!] };
  if (b.kind === "colour" && /^#[0-9a-f]{6}$/i.test(b.value || "")) return { css: b.value! };
  return { css: "#f4f4f5" };
}

function card(page: Page, events: Ev[], ev: Ev | null) {
  const avatar = page.logo && /^https:\/\//.test(page.logo)
    ? h("img", { src: page.logo, width: 64, height: 64, style: { width: 64, height: 64, borderRadius: 32, objectFit: "cover" } })
    : h("div", { style: { width: 64, height: 64, borderRadius: 32, background: "#111", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 600 } }, initials(page.title));
  const row = (e: Ev, last: boolean) => h("div", { key: e.slug, style: { display: "flex", alignItems: "center", padding: "18px 0", borderBottom: last ? "none" : "1px solid #f0f0f0" } },
    h("div", { style: { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 } },
      h("div", { style: { fontSize: 19, fontWeight: 600, color: "#111" } }, clean(e.title, 40)),
      h("div", { style: { fontSize: 15, color: "#616161", marginTop: 4 } }, `${len(e.duration)} · ${PLACE[e.locations?.[0]?.kind || ""] || "Online"}`)),
    h("div", { style: { fontSize: 17, fontWeight: 600, color: "#111", marginLeft: 16 } }, price(e.price)));
  const body = ev
    ? h("div", { style: { display: "flex", flexDirection: "column", marginTop: 20 } },
      h("div", { style: { fontSize: 30, fontWeight: 600, color: "#111", lineHeight: 1.2 } }, clean(ev.title, 44)),
      ev.description ? h("div", { style: { fontSize: 17, color: "#424242", marginTop: 12, lineHeight: 1.45 } }, clean(ev.description, 120)) : null,
      h("div", { style: { display: "flex", flexDirection: "column", marginTop: 18, fontSize: 17, color: "#424242" } },
        h("div", { style: { display: "flex", marginBottom: 10 } }, len(ev.duration)),
        h("div", { style: { display: "flex", marginBottom: 10 } }, PLACE[ev.locations?.[0]?.kind || ""] || "Online"),
        h("div", { style: { display: "flex" } }, Number(ev.price) > 0 ? `${ngn(Number(ev.price))}, paid when you book` : "Free")))
    : h("div", { style: { display: "flex", flexDirection: "column", marginTop: 8 } }, ...events.slice(0, 3).map((e, i, a) => row(e, i === a.length - 1)));
  return h("div", { style: { position: "absolute", left: 300, top: 64, width: 600, height: 420, background: "#fff", borderRadius: 18, padding: "32px 36px", display: "flex", flexDirection: "column", boxShadow: "0 12px 40px rgba(0,0,0,0.18)" } },
    h("div", { style: { display: "flex", alignItems: "center", flexDirection: ev ? "row" : "column" } },
      avatar,
      h("div", { style: { display: "flex", flexDirection: "column", alignItems: ev ? "flex-start" : "center", marginLeft: ev ? 16 : 0, marginTop: ev ? 0 : 14 } },
        h("div", { style: { fontSize: ev ? 18 : 28, fontWeight: ev ? 500 : 600, color: ev ? "#616161" : "#111" } }, clean(page.title, 40)),
        !ev && page.about ? h("div", { style: { fontSize: 16, color: "#616161", marginTop: 6 } }, clean(page.about, 64)) : null)),
    !ev ? h("div", { style: { height: 1, background: "#f0f0f0", marginTop: 22 } }) : null,
    body);
}

async function png(page: Page, events: Ev[], ev: Ev | null) {
  const m = meta(page, ev), bg = background(page.bg);
  const big = m.head.length > 44;
  const top = h("div", { style: { position: "absolute", left: 0, top: 0, width: 1200, height: 430, display: "flex", overflow: "hidden", background: bg.css || "#f4f4f5" } },
    bg.img ? h("img", { src: bg.img, width: 1200, height: 430, style: { position: "absolute", left: 0, top: 0, width: 1200, height: 430, objectFit: "cover" } }) : null,
    bg.img && bg.dim ? h("div", { style: { position: "absolute", left: 0, top: 0, width: 1200, height: 430, background: `rgba(0,0,0,${bg.dim})` } }) : null,
    card(page, events, ev));
  const mark = `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="175" height="40" viewBox="79.8 9.4 58.3 13.2"><path d="${WORDMARK}" fill="#111"/></svg>`)}`;
  const band = h("div", { style: { position: "absolute", left: 0, top: 430, width: 1200, height: 200, background: "#fff", display: "flex", alignItems: "center", padding: "0 60px" } },
    h("div", { style: { display: "flex", flexGrow: 1, fontSize: big ? 46 : 56, fontWeight: 500, color: "#111", lineHeight: 1.08, letterSpacing: -1.2, maxWidth: 820 } }, m.head),
    h("div", { style: { display: "flex", flexDirection: "column", alignItems: "flex-end", marginLeft: 24 } },
      h("div", { style: { fontSize: 18, color: "#616161", marginBottom: 6 } }, "Made with"),
      h("img", { src: mark, width: 175, height: 40 })));
  const el = h("div", { style: { width: 1200, height: 630, display: "flex", position: "relative", background: "#fff", fontFamily: "Calamantus" } }, top, band);
  return new ImageResponse(el, {
    width: 1200, height: 630,
    fonts: [
      { name: "Calamantus", data: await font("Calamantus-Regular.ttf"), weight: 400, style: "normal" },
      { name: "Calamantus", data: await font("Calamantus-Medium.ttf"), weight: 500, style: "normal" },
      { name: "Calamantus", data: await font("Calamantus-SemiBold.ttf"), weight: 600, style: "normal" },
      { name: "Inter", data: await font("inter-naira-500.ttf"), weight: 500, style: "normal" },
      { name: "Inter", data: await font("inter-naira-600.ttf"), weight: 600, style: "normal" },
    ],
    headers: { "cache-control": "public, max-age=86400, s-maxage=604800", ...cors },
  });
}

Deno.serve(async (req) => {
  const u = new URL(req.url);
  const slug = (u.searchParams.get("slug") || "").toLowerCase();
  const evSlug = (u.searchParams.get("ev") || "").toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(slug) || (evSlug && !/^[a-z0-9-]{1,60}$/.test(evSlug))) return json({ error: "bad request" }, 400);
  const d = await load(slug);
  if (!d) return u.searchParams.get("format") === "meta" ? json({ found: false }, 404) : Response.redirect(`${SITE}/assets/og/share.jpg?v=3`, 302);
  const ev = evSlug ? d.events.find((e) => e.slug === evSlug) || null : null;
  const m = meta(d.page, ev);
  if (u.searchParams.get("format") === "meta") {
    const v = await hash(JSON.stringify([d.page.title, d.page.about, d.page.logo, d.page.bg, ev ? [ev.title, ev.description, ev.duration, ev.price, ev.locations] : d.events.slice(0, 3).map((e) => [e.title, e.duration, e.price, e.locations])]));
    return json({ found: true, title: m.title, desc: m.desc, image: `${SELF}?slug=${slug}${ev ? `&ev=${ev.slug}` : ""}&v=${v}`, url: `https://${slug}.encir.co/${ev ? ev.slug : ""}` });
  }
  try { return await png(d.page, d.events, ev); }
  catch (e) { console.error("enc-og", String(e)); return Response.redirect(`${SITE}/assets/og/share.jpg?v=3`, 302); }
});
