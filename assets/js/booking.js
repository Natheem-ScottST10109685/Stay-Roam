// Booking widget. Mount it anywhere with <div data-booking></div>.
// Needs config.js, pricing.js (before this file). Distance comes from OpenRouteService.
(function () {
  const S = window.SITE, P = window.PRICING;
  const root = document.querySelector("[data-booking]");
  if (!root) return;

  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const R = n => (n < 0 ? "-" : "") + "R" + Math.abs(Math.round(n)).toLocaleString("en-ZA");
  const wa = m => `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(m)}`;
  const AIRPORT = { label: "Cape Town International Airport (CPT)", c: [18.6017, -33.9715] };
  const hasKey = !!P.orsKey;
  const hasGoogleMapsKey = !!P.googleMapsApiKey;
  const cache = {};                       // address text -> [lon, lat]
  const state = { tab: "transfer", dir: "arrival", stops: 0 };

  const initialParams = new URLSearchParams(window.location.search);
  if (initialParams.get("tab") === "day") state.tab = "day";

  /* ----- date helpers (ISO strings, YYYY-MM-DD, so they compare and sort as text) ----- */
  const iso = d => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const nice = s => new Date(s + "T00:00:00Z").toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const short = s => new Date(s + "T00:00:00Z").toLocaleDateString("en-ZA", { day: "numeric", month: "short", timeZone: "UTC" });
  const todayIso = iso(new Date(Date.now() - new Date().getTimezoneOffset() * 60000)); // today in the visitor's own timezone
  const blocked = new Set();              // every day the Staria is already booked
  let availabilityKnown = true;

  const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const times = [];
  for (let h = 0; h < 24; h++) for (const m of ["00", "30"]) times.push(`${String(h).padStart(2, "0")}:${m}`);
  const sel = (id, label, items, ph = "Select", fmt = v => v) =>
    `<div class="bk-f"><label for="${id}">${label}</label><select id="${id}" name="${id}" required><option value="">${ph}</option>${items.map(v => `<option value="${v}">${fmt(v)}</option>`).join("")}</select></div>`;
  const addr = (id, label, ph, req = true) =>
    `<div class="bk-f"><label for="${id}">${label}</label><input id="${id}" name="${id}" data-addr autocomplete="off" list="dl-${id}" placeholder="${ph}" ${req ? "required" : ""}><datalist id="dl-${id}"></datalist></div>`;
  const pickupAddr = (id, label, ph) => hasGoogleMapsKey
    ? `<div class="bk-f"><label for="${id}-map">${label}</label><gmp-place-autocomplete id="${id}-map" class="bk-google-place" placeholder="${ph}" description="Select your ${label.toLowerCase()} location."></gmp-place-autocomplete><input type="hidden" id="${id}" name="${id}" data-addr><datalist id="dl-${id}"></datalist><p id="bk-maps-error" class="small error" role="status" hidden></p></div>`
    : addr(id, label, ph);

  root.innerHTML = `<div class="bk">
  <div class="bk-head">
    <div class="bk-tabs" role="tablist" aria-label="Booking type">
      <button type="button" role="tab" data-tab="transfer" aria-selected="true">Airport transfer</button>
      <button type="button" role="tab" data-tab="day" aria-selected="false">Chauffeur by the day</button>
    </div>
    <p class="bk-tag">Private driver &middot; Meet and greet &middot; Instant estimate</p>
  </div>
  <form id="bk-form" class="bk-body">
    <div data-panel="transfer">
      <div class="bk-radios"><label><input type="radio" name="trip" value="one" checked> One way</label><label><input type="radio" name="trip" value="return"> Return</label></div>
      <div class="bk-grid">
        ${addr("t-from", "From", "Hotel, villa or address")}
        <div class="bk-f"><label for="t-to">To <button type="button" class="bk-swap" id="bk-swap">&#8645; Swap</button></label><input id="t-to" name="t-to" data-addr autocomplete="off" list="dl-t-to" required><datalist id="dl-t-to"></datalist></div>
        <div class="bk-f bk-full">
          <label id="cal-t-label">Transfer date</label>
          <div id="cal-t" class="cal" role="group" aria-labelledby="cal-t-label"></div>
          <p id="cal-t-help" class="small muted" aria-live="polite"></p>
          <input type="hidden" id="t-date" name="t-date">
          <input type="hidden" id="r-date" name="r-date">
        </div>
        ${sel("t-time", "Pick-up time", times)}
        ${sel("t-guests", "Guests", rng(1, 9))}
        ${sel("t-bags", "Bags", rng(0, 15))}
      </div>
      <div class="bk-grid" id="bk-return" hidden>
        ${sel("r-time", "Return pick-up time", times)}
      </div>
    </div>
    <div data-panel="day" hidden>
      <div class="bk-grid">
        <div class="bk-f bk-full">
          <label id="cal-label">Pick-up and return dates</label>
          <div id="cal" class="cal" role="group" aria-labelledby="cal-label"></div>
          <p id="cal-help" class="small muted" aria-live="polite"></p>
          <input type="hidden" id="d-date" name="d-date">
          <input type="hidden" id="d-days" name="d-days" value="1">
        </div>
        ${sel("d-time", "Pick-up time", times)}
        ${sel("d-hours", "Hours per day", rng(4, P.maxHours), "Select", v => v + " hours")}
        ${pickupAddr("d-pickup", "Pick-up", "Search for a pick-up location")}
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
  const isReturn = () => form.elements.trip.value === "return";

  /* ----- availability calendar (used by both tabs) ----- */
  function makeCalendar(o) {
    const c = { y: +todayIso.slice(0, 4), m: +todayIso.slice(5, 7) - 1, start: "", end: "" };
    const nDays = () => (c.end ? Math.round((Date.parse(c.end + "T00:00:00Z") - Date.parse(c.start + "T00:00:00Z")) / 86400000) + 1 : 1);
    const picked = () => {
      if (!c.start) return [];
      return o.mode === "range" ? rng(0, nDays() - 1).map(i => addDays(c.start, i)) : (c.end ? [c.start, c.end] : [c.start]);
    };
    const conflicts = () => picked().filter(d => blocked.has(d));
    const intro = () => o.mode === "range"
      ? `Choose your first day on the calendar. Choose a later day for a range of up to ${P.maxDays} days, or continue with one day.`
      : (isReturn() ? "Choose your outbound date, then your return date." : "Choose your transfer date.");

    function monthHtml(y, m, range) {
      const first = new Date(Date.UTC(y, m, 1));
      const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const lead = (first.getUTCDay() + 6) % 7;
      const title = first.toLocaleDateString("en-ZA", { month: "long", year: "numeric", timeZone: "UTC" });
      let cells = "<span></span>".repeat(lead);
      for (let d = 1; d <= dim; d++) {
        const s = iso(new Date(Date.UTC(y, m, d)));
        const past = s < todayIso, bk = blocked.has(s), inR = range.includes(s);
        const tooLong = o.mode === "range" && c.start && !c.end && s > addDays(c.start, P.maxDays - 1);
        const cls = ["cal-d", bk ? "cal-x" : "", inR ? (bk ? "cal-bad" : "cal-sel") : "", s === c.start ? "cal-start" : "", c.end && s === c.end ? "cal-end" : ""].join(" ").trim();
        const label = `${nice(s)}${bk ? ", booked" : past ? ", past" : tooLong ? `, exceeds the ${P.maxDays}-day limit` : ", available"}${inR ? ", selected" : ""}`;
        cells += `<button type="button" class="${cls}" data-d="${s}" aria-label="${label}" aria-pressed="${inR}"${past || bk || tooLong ? " disabled" : ""}>${d}</button>`;
      }
      return `<div class="cal-m"><h4>${title}</h4><div class="cal-w">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(x => `<span>${x}</span>`).join("")}</div><div class="cal-g">${cells}</div></div>`;
    }
    function render() {
      const range = picked();
      const idx = c.y * 12 + c.m, cur = +todayIso.slice(0, 4) * 12 + (+todayIso.slice(5, 7) - 1);
      o.el.innerHTML = `<div class="cal-nav">
        <button type="button" class="bk-link" data-cal="-1" aria-label="Previous month"${idx <= cur ? " disabled" : ""}>&larr; Earlier</button>
        <button type="button" class="bk-link" data-cal="1" aria-label="Next month"${idx >= cur + 10 ? " disabled" : ""}>Later &rarr;</button></div>
        <div class="cal-months">${monthHtml(c.y, c.m, range)}${monthHtml(c.y, c.m + 1, range)}</div>
        <p class="cal-key"><span><i class="cal-dot x"></i>Booked</span><span><i class="cal-dot s"></i>Your dates</span></p>`;
    }
    // Return true only when the chosen dates are complete and free.
    function check() {
      const help = o.help;
      if (!c.start) { help.className = "small muted"; help.textContent = intro(); return false; }
      const bad = conflicts();
      if (bad.length) {
        help.className = "small error";
        help.textContent = `Not available: ${bad.map(short).join(", ")}. Please choose a different ${o.mode === "range" ? "date range" : "date"}.`;
        return false;
      }
      help.className = "small muted";
      if (o.mode === "range") {
        const n = nDays();
        help.textContent = n > 1
          ? `${n} days: ${nice(c.start)} to ${nice(c.end)}. These days are free.`
          : `1 day: ${nice(c.start)}. ${c.end ? "This day is free." : "Choose a later day to extend your hire, or continue with one day."}`;
        return true;
      }
      if (isReturn()) {
        if (!c.end) { help.textContent = `Outbound: ${nice(c.start)}. Now choose your return date.`; return false; }
        help.textContent = `Outbound ${nice(c.start)}, return ${nice(c.end)}. Both days are free.`;
        return true;
      }
      help.textContent = `${nice(c.start)}. This day is free.`;
      return true;
    }
    function save() { o.write(c, nDays()); }
    function refresh() {
      if (o.mode === "pair" && !isReturn()) c.end = "";
      save(); render(); check();
    }
    o.el.addEventListener("click", e => {
      const nav = e.target.closest("[data-cal]"), day = e.target.closest("[data-d]");
      if (nav && !nav.disabled) {
        const d = new Date(Date.UTC(c.y, c.m + +nav.dataset.cal, 1));
        c.y = d.getUTCFullYear(); c.m = d.getUTCMonth(); render();
      } else if (day && !day.disabled) {
        const s = day.dataset.d;
        const twoClicks = o.mode === "range" || isReturn();
        if (!twoClicks || !c.start || c.end || s < c.start) { c.start = s; c.end = ""; } else { c.end = s; }
        save(); render(); check();
      }
    });
    return { c, render, check, refresh };
  }

  const dayCal = makeCalendar({
    el: $("#cal"), help: $("#cal-help"), mode: "range",
    write: (c, n) => { $("#d-date").value = c.start; $("#d-days").value = String(c.start ? n : 1); }
  });
  const transferCal = makeCalendar({
    el: $("#cal-t"), help: $("#cal-t-help"), mode: "pair",
    write: c => { $("#t-date").value = c.start; $("#r-date").value = c.end; }
  });
  const calFor = () => (state.tab === "day" ? dayCal : transferCal);

  async function loadAvailability() {
    const add = (a, b) => { const e = b && b >= a ? b : a; for (let d = a, i = 0; d <= e && i < 800; d = addDays(d, 1), i++) blocked.add(d); };
    const normalizeDate = value => {
      const date = value.replace(/"/g, "").trim();
      let year, month, day;
      const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date);
      if (isoDate) [, year, month, day] = isoDate;
      else {
        const localDate = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(date);
        if (!localDate) return "";
        [, day, month, year] = localDate;
      }
      const y = +year, m = +month, d = +day;
      const parsed = new Date(Date.UTC(y, m - 1, d));
      if (y < 1000 || parsed.getUTCFullYear() !== y || parsed.getUTCMonth() !== m - 1 || parsed.getUTCDate() !== d) return "";
      return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    };
    (P.blockedDates || []).forEach(r => add(r.start, r.end));
    if (P.availabilityCsv) {
      try {
        const r = await fetch(P.availabilityCsv + (P.availabilityCsv.includes("?") ? "&" : "?") + "t=" + Date.now());
        if (!r.ok) throw new Error("bad response");
        (await r.text()).split(/\r?\n/).forEach(line => {
          const [start, end] = line.split(",");
          const a = normalizeDate(start || ""), b = normalizeDate(end || "");
          if (a) add(a, b && b >= a ? b : a);
        });
      } catch (x) {
        console.error("Could not load availability CSV:", x);
        availabilityKnown = false;
        const msg = "We could not load live availability. Choose your dates and we will confirm them when we reply.";
        $("#cal-help").textContent = msg; $("#cal-t-help").textContent = msg;
      }
    }
    [dayCal, transferCal].forEach(x => { x.render(); if (x.c.start) x.check(); });
  }

  /* ----- tabs, direction, return, stops ----- */
  function sync() {
    $$("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === state.tab));
    $$("[data-panel]").forEach(p => {
      const on = p.dataset.panel === state.tab;
      p.hidden = !on;
      $$("input,select", p).forEach(el => (el.disabled = !on));
    });
    const ret = isReturn() && state.tab === "transfer";
    $("#bk-return").hidden = !ret;
    $$("#bk-return input,#bk-return select").forEach(el => (el.disabled = !ret));
    $("#cal-t-label").textContent = isReturn() ? "Outbound and return dates" : "Transfer date";
    const from = $("#t-from"), to = $("#t-to"), arrival = state.dir === "arrival";
    const [air, adr] = arrival ? [from, to] : [to, from];
    air.value = AIRPORT.label; air.readOnly = true; air.removeAttribute("list");
    adr.readOnly = false; adr.setAttribute("list", "dl-" + adr.id); adr.placeholder = "Hotel, villa or address";
    if (adr.value === AIRPORT.label) adr.value = "";
    $("#bk-delstop").hidden = state.stops === 0;
  }
  $$("[data-tab]").forEach(b => b.addEventListener("click", () => { state.tab = b.dataset.tab; result.innerHTML = ""; sync(); }));
  $$('input[name="trip"]').forEach(r => r.addEventListener("change", () => { sync(); transferCal.refresh(); }));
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
  sync();
  dayCal.refresh();
  transferCal.refresh();
  loadAvailability();
  loadGoogleMapsPlaces();

  async function loadGoogleMapsPlaces() {
    if (!hasGoogleMapsKey) return;
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(P.googleMapsApiKey)}&loading=async&v=weekly`;
        script.async = true;
        script.onerror = () => reject(new Error("Google Maps JavaScript API failed to load."));
        script.onload = resolve;
        document.head.appendChild(script);
      });
      await window.google.maps.importLibrary("places");
      await customElements.whenDefined("gmp-place-autocomplete");
      const picker = $("#d-pickup-map");
      const pickup = $("#d-pickup");
      picker.includedRegionCodes = ["za"];
      picker.locationBias = { north: -33.5, south: -34.5, east: 19.2, west: 18 };
      let selectedText = "";
      picker.addEventListener("input", () => {
        setTimeout(() => {
          if (picker.value !== selectedText) pickup.value = "";
        }, 0);
      });
      picker.addEventListener("gmp-select", async event => {
        pickup.value = "";
        try {
          const place = event.placePrediction.toPlace();
          await place.fetchFields({ fields: ["formattedAddress", "location"] });
          if (!place.formattedAddress || !place.location) throw new Error("The selected place did not include an address and location.");
          selectedText = picker.value;
          pickup.value = place.formattedAddress;
          cache[pickup.value] = [place.location.lng(), place.location.lat()];
          $("#bk-maps-error").hidden = true;
        } catch (error) {
          console.error("Could not read the selected Google Maps location:", error);
          $("#bk-maps-error").textContent = "We could not use that location. Please select another suggestion.";
          $("#bk-maps-error").hidden = false;
        }
      });
    } catch (error) {
      console.error("Could not load Google Maps pickup suggestions:", error);
      const picker = $("#d-pickup-map");
      const pickup = $("#d-pickup");
      picker.hidden = true;
      pickup.type = "text";
      pickup.hidden = false;
      pickup.required = true;
      pickup.placeholder = "Hotel, villa or address";
      picker.previousElementSibling.setAttribute("for", "d-pickup");
      $("#bk-maps-error").textContent = "Google Maps suggestions could not be loaded. Enter your pick-up address manually.";
      $("#bk-maps-error").hidden = false;
    }
  }

  /* ----- address suggestions and distance (OpenRouteService) ----- */
  let timer;
  root.addEventListener("input", e => {
    const el = e.target;
    if (!hasKey || !el.matches("[data-addr]") || el.readOnly) return;
    const listId = el.getAttribute("list");
    if (!listId) return; // Google Maps controls manage their own selected address.
    clearTimeout(timer);
    const q = el.value.trim();
    if (q.length < 4) return;
    timer = setTimeout(async () => {
      try {
        const r = await fetch(`https://api.openrouteservice.org/geocode/autocomplete?api_key=${P.orsKey}&text=${encodeURIComponent(q)}&boundary.country=ZA&focus.point.lon=18.42&focus.point.lat=-33.92&size=5`);
        const j = await r.json();
        $("#" + listId).innerHTML = (j.features || []).map(f => { cache[f.properties.label] = f.geometry.coordinates; return `<option value="${esc(f.properties.label)}">`; }).join("");
      } catch (x) { /* Suggestions are optional. */ }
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
    const isDay = state.tab === "day";
    const fail = msg => { err.textContent = msg; err.hidden = false; };
    const cc = calFor();
    if (!cc.c.start) return fail(isDay ? "Please choose your first day on the calendar." : "Please choose your transfer date on the calendar.");
    if (!isDay && isReturn() && !cc.c.end) return fail("Please choose your return date on the calendar.");
    if (!cc.check()) return fail(isDay ? "Some of those days are already booked. Please choose a different date range." : "That date is already booked. Please choose another date.");
    if (isDay && !$("#d-pickup").value.trim()) {
      return fail($("#d-pickup-map") && !$("#d-pickup-map").hidden
        ? "Choose a pick-up location from the Google Maps suggestions."
        : "Enter a pick-up address.");
    }
    if (!form.reportValidity()) return;
    const btn = $(".bk-go");
    btn.disabled = true; btn.textContent = "Working it out…";
    try {
      const v = id => ($("#" + id) || {}).value || "";
      const els = isDay
        ? [$("#d-pickup"), ...$$("#bk-stops input"), $("#d-end").value.trim() ? $("#d-end") : $("#d-pickup")]
        : [$("#t-from"), $("#t-to")];
      const d = isDay
        ? { type: "day", date: v("d-date"), days: +v("d-days"), time: v("d-time"), hours: +v("d-hours"), guests: v("d-guests"), bags: v("d-bags"), pickup: v("d-pickup"), stops: $$("#bk-stops input").map(i => i.value), end: v("d-end") || "Return to pick-up" }
        : { type: "transfer", date: v("t-date"), time: v("t-time"), guests: v("t-guests"), bags: v("t-bags"), from: v("t-from"), to: v("t-to"), dir: state.dir, ret: isReturn(), rdate: v("r-date"), rtime: v("r-time") };
      if (isDay) d.endDate = addDays(d.date, d.days - 1);
      else {
        const taken = [d.date, d.ret ? d.rdate : ""].filter(x => x && blocked.has(x));
        if (taken.length) throw new Error(`The vehicle is already booked on ${taken.map(short).join(" and ")}, so we cannot take a transfer then. Please choose another date.`);
      }
      let km, min;
      if (hasKey) {
        const coords = []; for (const el of els) coords.push(await coord(el));
        ({ km, min } = await route(coords));
      } else {
        km = parseFloat(v("bk-manual")); min = (km / P.avgSpeedKmh) * 60;
      }
      const q = isDay
        ? window.priceDay({ km, driveMin: min, stops: d.stops.length, hours: d.hours, time: d.time, days: d.days })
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
    if (d.type === "day") {
      const when = d.days > 1 ? `${nice(d.date)} to ${nice(d.endDate)} (${d.days} days)` : nice(d.date);
      return [`Chauffeur by the day`, `Date: ${when}, pick-up at ${d.time}, ${d.hours} hours${d.days > 1 ? " per day" : ""}`, `Pick-up: ${d.pickup}`, ...d.stops.map((s, i) => `Stop ${i + 1}: ${s}`), `Finish: ${d.end}`, `Guests: ${d.guests}, bags: ${d.bags}`];
    }
    return [`Airport transfer (${d.ret ? "return" : "one way"})`, `From: ${d.from}`, `To: ${d.to}`, `Date: ${nice(d.date)} at ${d.time}`, ...(d.ret ? [`Return: ${nice(d.rdate)} at ${d.rtime}`] : []), `Guests: ${d.guests}, bags: ${d.bags}`];
  }
  function showResult(d, q, km, min) {
    const it = itinerary(d);
    const hrs = Math.floor(min / 60), mins = Math.round(min % 60);
    const body = q.needsQuote
      ? `<p class="note">${esc(q.reason)} Send the request below and we will reply with a price.</p>`
      : `<p class="muted small">Driving distance about ${Math.ceil(km)} km, about ${hrs ? hrs + " h " : ""}${mins} min of driving.${q.hoursRaised ? ` We raised your booking to ${q.billedHours} hours because the route needs that long.` : ""}</p>
         <div class="table-scroll"><table class="bk-lines"><tbody>${q.lines.map(l => `<tr><td>${esc(l.label)}</td><td>${R(l.amount)}</td></tr>`).join("")}</tbody><tfoot><tr><th>Estimated total</th><th>${R(q.total)}</th></tr></tfoot></table></div>
         <p class="small muted">Per vehicle, up to 9 passengers. Tolls and parking are not included. This is an estimate. We confirm availability and the final price in writing before you pay.</p>`;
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
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function sendRequest(ev, d, q, it) {
    ev.preventDefault();
    const f = ev.target;
    if (!f.reportValidity() || f.elements.website.value) return;
    const st = $("#bk-status"), b = f.querySelector("button");
    const ref = `BK-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(Math.random() * 9000) + 1000}`;
    const g = id => (document.getElementById(id) || {}).value || "";
    const breakdown = q.needsQuote ? "Custom quote needed" : q.lines.map(l => `  ${l.label}: ${R(l.amount)}`).join("\n") + `\n  ESTIMATED TOTAL: ${R(q.total)}`;
    const text = `Reference: ${ref}\n\n${it.join("\n")}\n\nPrice estimate:\n${breakdown}\n\nName: ${g("q-name")}\nEmail: ${g("q-email")}\nPhone: ${g("q-phone")}${d.type === "transfer" ? "\nFlight: " + g("q-flight") : ""}\nNotes: ${g("q-notes") || "none"}${availabilityKnown ? "" : "\n\nNOTE: live availability could not be loaded for this client, so check the dates before confirming."}`;
    const waBtn = `<a class="btn btn-primary" href="${wa("Hi, I have just requested booking " + ref + ".\n\n" + text)}" target="_blank" rel="noopener">Send this on WhatsApp</a>`;
    const emailSubject = `Booking request ${ref}`;
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(S.email)}&su=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(text)}`;
    const emailBtn = `<a class="btn btn-primary" href="${esc(gmailUrl)}" target="_blank" rel="noopener">Open in Gmail</a>`;
    st.hidden = false; st.innerHTML = "<p>Sending your request&hellip;</p>"; b.disabled = true;
    try {
      if (!S.web3formsKey) throw new Error("web3formsKey is empty in config.js");
      const r = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: S.web3formsKey, subject: `Booking request ${ref}: ${d.type === "day" ? "Chauffeur by the day" : "Airport transfer"}${q.needsQuote ? "" : " " + R(q.total)}`, from_name: S.name, name: g("q-name"), email: g("q-email"), phone: g("q-phone"), reference: ref, message: text }) });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.message || "Web3Forms rejected the request");
      st.innerHTML = `<h3>Request received</h3><p>Thank you. Your reference is <strong>${ref}</strong>.</p>
        <p>We will check the vehicle is free and reply by email or WhatsApp with our payment details. Please then pay by EFT using <strong>${ref}</strong> as the payment reference, and email or WhatsApp us your proof of payment.</p>
        <p class="note small">Your dates are only reserved once your payment has reached our account. Until then another client may take them.</p><div class="actions">${waBtn}${emailBtn}</div>`;
      f.hidden = true;
    } catch (x) {
      console.error("Booking request failed:", x);
      st.innerHTML = `<p class="error" role="alert">We could not send your request. Please try again, or send it by WhatsApp or email instead.</p><div class="actions">${waBtn}${emailBtn}</div>`;
      b.disabled = false;
    }
  }
})();
