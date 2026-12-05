// Maison Yin waitlist → Klaviyo (client-side API, public key only).
// SETUP: paste your Klaviyo Public API Key (6 chars, aka Site ID) and the "Founding Circle" list ID.
const KLAVIYO_PUBLIC_KEY = "U6gswE";   // e.g. "AbC123"
const KLAVIYO_LIST_ID = "XSwunp";      // e.g. "XyZ789"
const REVISION = "2024-10-15";

// Anonymous visitor id: lets one-tap votes count without an email, and links them to the profile if she joins later.
function anonId(){ try{ let a=localStorage.getItem("my_anon"); if(!a){ a="my-"+crypto.randomUUID(); localStorage.setItem("my_anon",a);} return a; }catch(e){ return "my-"+Math.random().toString(36).slice(2); } }
function voted(sku,v){ try{ if(v) localStorage.setItem("my_vote_"+sku,v); return localStorage.getItem("my_vote_"+sku); }catch(e){ return null; } }

document.querySelectorAll(".card").forEach(card => {
  const sku = card.dataset.sku, btns = card.querySelectorAll(".vote-btn"), done = card.querySelector(".vote-done");
  const mark = v => { btns.forEach(b => b.classList.toggle("on", b.dataset.vote === v)); done.hidden = false; };
  const prev = voted(sku); if (prev) mark(prev);
  btns.forEach(b => b.addEventListener("click", async () => {
    const v = b.dataset.vote; if (voted(sku) === v) return;
    mark(v); voted(sku, v);
    if (!KLAVIYO_PUBLIC_KEY) return;
    try { await kl("events", { data: { type: "event", attributes: {
      metric: { data: { type: "metric", attributes: { name: "Product Vote" } } },
      profile: { data: { type: "profile", attributes: { anonymous_id: anonId() } } },
      properties: { sku, product: card.dataset.name, vote: v } } } }); } catch (e) {}
  }));
});

const modal = document.getElementById("modal");
const form = document.getElementById("wl");
const thanks = document.getElementById("thanks");
const err = document.getElementById("err");
let current = { sku: "GENERAL", name: "Founding Circle" };

document.querySelectorAll(".join").forEach(btn => {
  btn.addEventListener("click", () => {
    const card = btn.closest(".card");
    current = card ? { sku: card.dataset.sku, name: card.dataset.name } : { sku: "GENERAL", name: "Founding Circle" };
    document.getElementById("m-sku").textContent = card ? current.name : "Founding Circle";
    document.getElementById("q-price").hidden = !card;
    form.hidden = false; thanks.hidden = true; err.hidden = true; form.reset();
    modal.hidden = false;
    form.email.focus();
  });
});
modal.addEventListener("click", e => { if (e.target === modal || e.target.classList.contains("close")) modal.hidden = true; });
document.addEventListener("keydown", e => { if (e.key === "Escape") modal.hidden = true; });

async function kl(path, body) {
  const r = await fetch(`https://a.klaviyo.com/client/${path}/?company_id=${KLAVIYO_PUBLIC_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/vnd.api+json", revision: REVISION },
    body: JSON.stringify(body)
  });
  if (!r.ok && r.status !== 202) throw new Error(r.status);
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || "")) return showErr("Please enter a valid email.");
  if (!d.consent) return showErr("Please tick the consent box to join.");
  if (!KLAVIYO_PUBLIC_KEY || !KLAVIYO_LIST_ID) return showErr("The waitlist opens shortly. Please try again soon.");

  const props = {
    my_interest_sku: current.sku,
    my_moment: d.moment || null,
    my_format_pref: d.format || null,
    [`my_price_${current.sku}`]: d.price || null
  };
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true; btn.textContent = "Reserving…";
  try {
    await kl("subscriptions", { data: { type: "subscription", attributes: {
      custom_source: `maisonyin.com · ${current.sku}`,
      profile: { data: { type: "profile", attributes: { email: d.email, anonymous_id: anonId(), properties: props,
        subscriptions: { email: { marketing: { consent: "SUBSCRIBED" } } } } } } },
      relationships: { list: { data: { type: "list", id: KLAVIYO_LIST_ID } } } } });
    await kl("events", { data: { type: "event", attributes: {
      metric: { data: { type: "metric", attributes: { name: "Waitlist Interest" } } },
      profile: { data: { type: "profile", attributes: { email: d.email } } },
      properties: { sku: current.sku, product: current.name, price_response: d.price || null, moment: d.moment || null, format_pref: d.format || null } } } });
    form.hidden = true; thanks.hidden = false;
  } catch (x) {
    showErr("Something went wrong. Please try again, or email hello@maisonyin.com.");
  } finally { btn.disabled = false; btn.textContent = "Reserve my place"; }
});
function showErr(m){ err.textContent = m; err.hidden = false; }
