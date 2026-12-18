// Booking widget. Mount it anywhere with <div data-booking></div>.
// Needs config.js, pricing.js (before this file). Distance comes from OpenRouteService.
(function () {
  const S = window.SITE, P = window.PRICING;
  const root = document.querySelector("[data-booking]");
  if (!root) return;

  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const currencyOptions = Object.entries(P.currencies).map(([code, c]) =>
    `<option value="${code}">${esc(c.label)} (${code})</option>`
  ).join("");
  const R = n => {
    const code = state.currency || "ZAR";
    const c = P.currencies[code] || P.currencies.ZAR;
    const amount = Math.abs(n) * c.rate;
    const formatted = amount.toLocaleString("en-ZA", {
      minimumFractionDigits: c.decimals,
      maximumFractionDigits: c.decimals
    });
    return (n < 0 ? "-" : "") + c.symbol + formatted;
  };
  const wa = m => `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(m)}`;
  const AIRPORT = { label: "Cape Town International Airport (CPT)", c: [18.6017, -33.9715] };
  const hasKey = !!P.orsKey;
  const cache = {};                       // address text -> [lon, lat]
  const state = { tab: "transfer", dir: "arrival", stops: 0, currency: "ZAR" };
  let lastEstimate = null;

  const initialParams = new URLSearchParams(window.location.search);
  if (initialParams.get("tab") === "day") state.tab = "day";

  const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const times = [];
  for (let h = 0; h < 24; h++) for (const m of ["00", "30"]) times.push(`${String(h).padStart(2, "0")}:${m}`);
  const sel = (id, label, items, ph = "Select", fmt = v => v) =>
    `<div class="bk-f"><label for="${id}">${label}</label><select id="${id}" name="${id}" required><option value="">${ph}</option>${items.map(v => `<option value="${v}">${fmt(v)}</option>`).join("")}</select></div>`;
  const addr = (id, label, ph, req = true) =>
    `<div class="bk-f"><label for="${id}">${label}</label><input id="${id}" name="${id}" data-addr autocomplete="off" list="dl-${id}" placeholder="${ph}" ${req ? "required" : ""}><datalist id="dl-${id}"></datalist></div>`;
  const when = p => `<div class="bk-f"><label for="${p}-date">Date</label><input type="date" id="${p}-date" name="${p}-date" required></div>${sel(p + "-time", "Time", times)}`;

  root.innerHTML = `<div class="bk">
  <div class="bk-head">
    <div>
      <div class="bk-tabs" role="tablist" aria-label="Booking type">
        <button type="button" role="tab" data-tab="transfer" aria-selected="true">Airport transfer</button>
        <button type="button" role="tab" data-tab="day" aria-selected="false">Chauffeur by the day</button>
      </div>
    </div>
    <div class="bk-currency"><label for="bk-currency">Estimate currency</label><select id="bk-currency" name="bk-currency">${currencyOptions}</select></div>
  </div>
  <form id="bk-form" class="bk-body">
    <div data-panel="transfer">
      <div class="bk-radios"><label><input type="radio" name="trip" value="one" checked> One way</label><label><input type="radio" name="trip" value="return"> Return</label></div>
      <div class="bk-grid">
        ${addr("t-from", "From", "Hotel, villa or address")}
        <div class="bk-f"><label for="t-to">To <button type="button" class="bk-swap" id="bk-swap">&#8645; Swap</button></label><input id="t-to" name="t-to" data-addr autocomplete="off" list="dl-t-to" required><datalist id="dl-t-to"></datalist></div>
        ${when("t")}
        ${sel("t-guests", "Guests", rng(1, 9))}
        ${sel("t-bags", "Bags", rng(0, 15))}
      </div>
      <div class="bk-grid" id="bk-return" hidden>
        <div class="bk-f"><label for="r-date">Return date</label><input type="date" id="r-date" name="r-date" required></div>
        ${sel("r-time", "Return pick-up time", times)}
      </div>
    </div>
    <div data-panel="day" hidden>
      <div class="bk-grid">
        ${addr("d-pickup", "Pick-up", "Hotel, villa or address")}
        ${when("d")}
        ${sel("d-hours", "Duration", rng(4, P.maxHours), "Select", v => v + " hours")}
        ${sel("d-guests", "Guests", rng(1, 9))}
        ${sel("d-bags", "Bags", rng(0, 15))}
      </div>
      <div id="bk-stops" class="bk-grid"></div>
      <p class="bk-stopbtns"><button type="button" class="bk-link" id="bk-addstop">+ Add a stop</button> <button type="button" class="bk-link" id="bk-delstop" hidden>Remove last stop</button></p>
      <div class="bk-grid">${addr("d-end", "Finish at", "Leave blank to return to pick-up", false)}</div>
    </div>
    ${hasKey ? "" : `<div class="bk-grid"><div class="bk-f"><label for="bk-manual">Estimated total distance (km)</label><input type="number" id="bk-manual" min="1" step="1" required><small>Address lookup is not switched on yet, so type the distance.</small></div></div>`}
    <button class="btn btn-primary bk-go" type="submit">Get my price</button>
    <p id="bk-error" class="error" role="alert" hidden></p>
  </form>
  <div id="bk-result" aria-live="polite"></div>
</div>`;

  const form = $("#bk-form"), err = $("#bk-error"), result = $("#bk-result");
  const today = new Date().toISOString().slice(0, 10);
  $$('input[type="date"]').forEach(d => (d.min = today));

  /* ----- tabs, direction, return, stops ----- */
  function sync() {
    $$("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === state.tab));
    $$("[data-panel]").forEach(p => {
      const on = p.dataset.panel === state.tab;
      p.hidden = !on;
      $$("input,select", p).forEach(el => (el.disabled = !on));
    });
    const ret = form.elements.trip.value === "return" && state.tab === "transfer";
    $("#bk-return").hidden = !ret;
    $$("#bk-return input,#bk-return select").forEach(el => (el.disabled = !ret));
    const from = $("#t-from"), to = $("#t-to"), arrival = state.dir === "arrival";
    const [air, adr] = arrival ? [from, to] : [to, from];
    air.value = AIRPORT.label; air.readOnly = true; air.removeAttribute("list");
    adr.readOnly = false; adr.setAttribute("list", "dl-" + adr.id); adr.placeholder = "Hotel, villa or address";
    if (adr.value === AIRPORT.label) adr.value = "";
    $("#bk-delstop").hidden = state.stops === 0;
  }
  $$("[data-tab]").forEach(b => b.addEventListener("click", () => { state.tab = b.dataset.tab; result.innerHTML = ""; sync(); }));
  $$('input[name="trip"]').forEach(r => r.addEventListener("change", sync));
  $("#bk-swap").addEventListener("click", () => {
    const v = (state.dir === "arrival" ? $("#t-to") : $("#t-from")).value;
    state.dir = state.dir === "arrival" ? "departure" : "arrival";
    sync();
    (state.dir === "arrival" ? $("#t-to") : $("#t-from")).value = v;
  });
  $("#bk-addstop").addEventListener("click", () => {
    if (state.stops >= 6) return;
    state.stops++;
    $("#bk-stops").insertAdjacentHTML("beforeend", addr("d-s" + state.stops, "Stop " + state.stops, "Hotel, attraction or address"));
    sync();
  });
  $("#bk-delstop").addEventListener("click", () => {
    $("#bk-stops").lastElementChild.remove();
    state.stops--;
    sync();
  });
  $("#bk-currency").addEventListener("change", e => {
    state.currency = e.target.value;
    if (lastEstimate) showResult(lastEstimate.d, lastEstimate.q, lastEstimate.km, lastEstimate.min, false);
  });
  sync();

  /* ----- address suggestions and distance (OpenRouteService) ----- */
  let timer;
  root.addEventListener("input", e => {
    const el = e.target;
    if (!hasKey || !el.matches("[data-addr]") || el.readOnly) return;
    clearTimeout(timer);
    const q = el.value.trim();
    if (q.length < 4) return;
    timer = setTimeout(async () => {
      try {
        const r = await fetch(`https://api.openrouteservice.org/geocode/autocomplete?api_key=${P.orsKey}&text=${encodeURIComponent(q)}&boundary.country=ZA&focus.point.lon=18.42&focus.point.lat=-33.92&size=5`);
        const j = await r.json();
        $("#" + el.getAttribute("list")).innerHTML = (j.features || []).map(f => { cache[f.properties.label] = f.geometry.coordinates; return `<option value="${esc(f.properties.label)}">`; }).join("");
      } catch (x) { /* suggestions are optional */ }
    }, 400);
  });
  async function coord(el) {
    const v = el.value.trim();
    if (v === AIRPORT.label) return AIRPORT.c;
    if (cache[v]) return cache[v];
    const r = await fetch(`https://api.openrouteservice.org/geocode/search?api_key=${P.orsKey}&text=${encodeURIComponent(v)}&boundary.country=ZA&focus.point.lon=18.42&focus.point.lat=-33.92&size=1`);
    const j = await r.json();
    if (!j.features || !j.features.length) throw new Error(`We could not find "${v}". Try adding the suburb.`);
    return (cache[v] = j.features[0].geometry.coordinates);
  }
  async function route(coords) {
    const r = await fetch("https://api.openrouteservice.org/v2/directions/driving-car", { method: "POST", headers: { Authorization: P.orsKey, "Content-Type": "application/json" }, body: JSON.stringify({ coordinates: coords }) });
    const j = await r.json();
    if (!r.ok || !j.routes || !j.routes.length) throw new Error("We could not work out the route. Please check the addresses.");
    const s = j.routes[0].summary;
    return { km: s.distance / 1000, min: s.duration / 60 };
  }

  /* ----- quote ----- */
  form.addEventListener("submit", async e => {
    e.preventDefault();
    err.hidden = true;
    if (!form.reportValidity()) return;
    const btn = $(".bk-go");
    btn.disabled = true; btn.textContent = "Working it out…";
    try {
      const v = id => ($("#" + id) || {}).value || "";
      const isDay = state.tab === "day";
      const arrival = state.dir === "arrival";
      const els = isDay
        ? [$("#d-pickup"), ...$$("#bk-stops input"), $("#d-end").value.trim() ? $("#d-end") : $("#d-pickup")]
        : [$("#t-from"), $("#t-to")];
      let km, min;
      if (hasKey) {
        const coords = []; for (const el of els) coords.push(await coord(el));
        ({ km, min } = await route(coords));
      } else {
        km = parseFloat(v("bk-manual")); min = (km / P.avgSpeedKmh) * 60;
      }
      const d = isDay
        ? { type: "day", date: v("d-date"), time: v("d-time"), hours: +v("d-hours"), guests: v("d-guests"), bags: v("d-bags"), pickup: v("d-pickup"), stops: $$("#bk-stops input").map(i => i.value), end: v("d-end") || "Return to pick-up" }
        : { type: "transfer", date: v("t-date"), time: v("t-time"), guests: v("t-guests"), bags: v("t-bags"), from: v("t-from"), to: v("t-to"), dir: state.dir, ret: form.elements.trip.value === "return", rdate: v("r-date"), rtime: v("r-time") };
      const q = isDay
        ? window.priceDay({ km, driveMin: min, stops: d.stops.length, hours: d.hours, time: d.time })
        : window.priceTransfer({ km, legs: d.ret ? 2 : 1, times: [d.time, d.rtime] });
      showResult(d, q, km, min);
    } catch (x) {
      err.textContent = x.message || "Something went wrong. Please try again.";
      err.hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = "Get my price";
    }
  });

  /* ----- result and booking request ----- */
  function itinerary(d) {
    const fmtD = s => new Date(s + "T00:00").toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    if (d.type === "day") {
      return [`Chauffeur by the day`, `Date: ${fmtD(d.date)} at ${d.time}, ${d.hours} hours booked`, `Pick-up: ${d.pickup}`, ...d.stops.map((s, i) => `Stop ${i + 1}: ${s}`), `Finish: ${d.end}`, `Guests: ${d.guests}, bags: ${d.bags}`];
    }
    return [`Airport transfer (${d.ret ? "return" : "one way"})`, `From: ${d.from}`, `To: ${d.to}`, `Date: ${fmtD(d.date)} at ${d.time}`, ...(d.ret ? [`Return: ${fmtD(d.rdate)} at ${d.rtime}`] : []), `Guests: ${d.guests}, bags: ${d.bags}`];
  }
  function showResult(d, q, km, min, scroll = true) {
    lastEstimate = { d, q, km, min };
    const it = itinerary(d);
    const hrs = Math.floor(min / 60), mins = Math.round(min % 60);
    const body = q.needsQuote
      ? `<p class="note">${esc(q.reason)} Send the request below and we will reply with a price.</p>`
      : `<p class="muted small">Driving distance about ${Math.ceil(km)} km, about ${hrs ? hrs + " h " : ""}${mins} min of driving.${q.hoursRaised ? ` We raised your booking to ${q.billedHours} hours because the route needs that long.` : ""}</p>
         <div class="table-scroll"><table class="bk-lines"><tbody>${q.lines.map(l => `<tr><td>${esc(l.label)}</td><td>${R(l.amount)}</td></tr>`).join("")}</tbody><tfoot><tr><th>Estimated total</th><th>${R(q.total)}</th></tr></tfoot></table></div>
         <p class="small muted">Per vehicle, up to 9 passengers. Tolls and parking are not included. This is an estimate. Indicative exchange rates are used for foreign currencies; we confirm the final price in writing before you pay.</p>`;
    result.innerHTML = `<div class="bk-res"><h3>Your estimate</h3><ul class="checks small">${it.map(l => `<li>${esc(l)}</li>`).join("")}</ul>${body}
      <h3 style="margin-top:1.8rem">Request this booking</h3>
      <form id="bk-req" class="bk-grid" style="margin-top:1rem">
        <div class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
        <div class="bk-f"><label for="q-name">Full name</label><input id="q-name" required autocomplete="name"></div>
        <div class="bk-f"><label for="q-email">Email address</label><input id="q-email" type="email" required autocomplete="email"></div>
        <div class="bk-f"><label for="q-phone">Contact number</label><input id="q-phone" type="tel" required autocomplete="tel"></div>
        ${d.type === "transfer" ? `<div class="bk-f"><label for="q-flight">Flight number</label><input id="q-flight" required placeholder="e.g. SA 123 (add the return flight too)"></div>` : ""}
        <div class="bk-f bk-full"><label for="q-notes">Special requests (optional)</label><textarea id="q-notes" rows="3"></textarea></div>
        <label class="check bk-full"><input type="checkbox" id="q-consent" required> <span>I agree to my details being used to respond to this request. See the <a href="privacy.html">privacy policy</a> and <a href="terms.html">terms</a>.</span></label>
        <div class="bk-full"><button class="btn btn-gold" type="submit">Request this booking</button></div>
      </form><div id="bk-status" class="status" role="status" hidden></div></div>`;
    $("#bk-req").addEventListener("submit", ev => sendRequest(ev, d, q, it));
    if (scroll) result.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function sendRequest(ev, d, q, it) {
    ev.preventDefault();
    const f = ev.target;
    if (!f.reportValidity() || f.website.value) return;
    const st = $("#bk-status"), b = f.querySelector("button");
    const ref = `BK-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(Math.random() * 9000) + 1000}`;
    const g = id => (document.getElementById(id) || {}).value || "";
    const breakdown = q.needsQuote ? "Custom quote needed" : q.lines.map(l => `  ${l.label}: ${R(l.amount)}`).join("\n") + `\n  ESTIMATED TOTAL: ${R(q.total)}`;
    const text = `Reference: ${ref}\n\n${it.join("\n")}\n\nPrice estimate:\n${breakdown}\n\nName: ${g("q-name")}\nEmail: ${g("q-email")}\nPhone: ${g("q-phone")}${d.type === "transfer" ? "\nFlight: " + g("q-flight") : ""}\nNotes: ${g("q-notes") || "none"}`;
    const waBtn = `<a class="btn btn-primary" href="${wa("Hi, I have just requested booking " + ref + ".\n\n" + text)}" target="_blank" rel="noopener">Send this on WhatsApp</a>`;
    st.hidden = false; st.innerHTML = "<p>Sending your request&hellip;</p>"; b.disabled = true;
    try {
      if (!S.web3formsKey) throw new Error("web3formsKey is empty in config.js");
      const r = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: S.web3formsKey, subject: `Booking request ${ref}: ${d.type === "day" ? "Chauffeur by the day" : "Airport transfer"}${q.needsQuote ? "" : " " + R(q.total)}`, from_name: S.name, name: g("q-name"), email: g("q-email"), phone: g("q-phone"), reference: ref, message: text }) });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.message || "Web3Forms rejected the request");
      st.innerHTML = `<h3>Request received</h3><p>Thank you. Your reference is <strong>${ref}</strong>. We will check availability and reply by email or WhatsApp with payment details. Your booking is not confirmed until we reply and your payment has reached our account.</p><div class="actions">${waBtn}</div>`;
      f.hidden = true;
    } catch (x) {
      console.error("Booking request failed:", x);
      st.innerHTML = `<p class="error" role="alert">We could not send your request. Please try again, or send it on WhatsApp instead.</p><div class="actions">${waBtn}</div>`;
      b.disabled = false;
    }
  }
})();
