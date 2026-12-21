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
  const AIRPORT = { label: "Cape Town International Airport (CPT)", c: [18.598498, -33.973045] };
  const hasKey = !!P.orsKey;
  const hasGeoapifyKey = !!(P.geoapifyApiKey && P.geoapifyApiKey.trim());
  const geoapifyUrl = (endpoint, text, limit) => {
    const params = new URLSearchParams({
      text,
      filter: "countrycode:za",
      limit: String(limit),
      bias: "proximity:18.4241,-33.9249",
      apiKey: P.geoapifyApiKey.trim()
    });
    return `https://api.geoapify.com/v1/geocode/${endpoint}?${params}`;
  };
  const cache = {};                       // address text -> [lon, lat]
  const validCoordinates = coordinates =>
    Array.isArray(coordinates) && coordinates.length >= 2 &&
    Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1]) &&
    Math.abs(coordinates[0]) <= 180 && Math.abs(coordinates[1]) <= 90;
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
  const cal = { y: +todayIso.slice(0, 4), m: +todayIso.slice(5, 7) - 1, start: "", end: "" };

  const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const times = [];
  for (let h = 0; h < 24; h++) for (const m of ["00", "30"]) times.push(`${String(h).padStart(2, "0")}:${m}`);
  const sel = (id, label, items, ph = "Select", fmt = v => v) =>
    `<div class="bk-f"><label for="${id}">${label}</label><select id="${id}" name="${id}" required><option value="">${ph}</option>${items.map(v => `<option value="${v}">${fmt(v)}</option>`).join("")}</select></div>`;
  const addr = (id, label, ph, req = true) =>
    `<div class="bk-f"><label for="${id}">${label}</label><input id="${id}" name="${id}" data-addr autocomplete="off" list="dl-${id}" placeholder="${ph}" ${req ? "required" : ""}><datalist id="dl-${id}"></datalist></div>`;
  const pickupAddr = (id, label, ph) =>
    `<div class="bk-f bk-pickup"><label for="${id}">${label}</label><div class="bk-autocomplete"><input id="${id}" name="${id}" data-addr autocomplete="off" placeholder="${ph}" required role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-suggestions"><div id="${id}-suggestions" class="bk-suggestions" role="listbox" aria-label="${label} suggestions" hidden></div></div><p id="${id}-suggestions-status" class="small muted" role="status" aria-live="polite"${hasGeoapifyKey ? " hidden" : ""}>${hasGeoapifyKey ? "" : "Address suggestions are unavailable. You can still enter your address manually."}</p></div>`;
  const when = p => `<div class="bk-f"><label for="${p}-date">Date</label><input type="date" id="${p}-date" name="${p}-date" required></div>${sel(p + "-time", "Time", times)}`;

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
        <div class="bk-f bk-full">
          <label id="cal-label">Pick-up and return dates</label>
          <div id="cal" class="cal" role="group" aria-labelledby="cal-label"></div>
          <p id="cal-help" class="small muted" aria-live="polite">Choose your first day on the calendar. Choose a later day for a range of up to ${P.maxDays} days, or continue with one day.</p>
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
    ${hasKey ? "" : `<p class="note small">Automatic route pricing is not configured yet. Please contact us for a quote.</p>`}
    <button class="btn btn-primary bk-go" type="submit">Get my price</button>
    <p id="bk-error" class="error" role="alert" hidden></p>
  </form>
  <div id="bk-result" aria-live="polite"></div>
</div>`;

  const form = $("#bk-form"), err = $("#bk-error"), result = $("#bk-result");
  $$('input[type="date"]').forEach(d => (d.min = todayIso));

  /* ----- availability calendar (day hire) ----- */
  const daysWanted = () => +($("#d-days").value || 1);
  const rangeOf = () => (cal.start ? rng(0, daysWanted() - 1).map(i => addDays(cal.start, i)) : []);
  const conflicts = () => rangeOf().filter(d => blocked.has(d));

  function monthHtml(y, m, range) {
    const first = new Date(Date.UTC(y, m, 1));
    const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7;                      // weeks start on Monday
    const title = first.toLocaleDateString("en-ZA", { month: "long", year: "numeric", timeZone: "UTC" });
    let cells = "<span></span>".repeat(lead);
    for (let d = 1; d <= dim; d++) {
      const s = iso(new Date(Date.UTC(y, m, d)));
      const past = s < todayIso, bk = blocked.has(s), inR = range.includes(s);
      const tooLong = cal.start && !cal.end && s > addDays(cal.start, P.maxDays - 1);
      const cls = ["cal-d", bk ? "cal-x" : "", inR ? (bk ? "cal-bad" : "cal-sel") : "", s === cal.start ? "cal-start" : "", cal.end && s === cal.end ? "cal-end" : ""].join(" ").trim();
      const label = `${nice(s)}${bk ? ", booked" : past ? ", past" : tooLong ? `, exceeds the ${P.maxDays}-day limit` : ", available"}${inR ? ", selected" : ""}`;
      cells += `<button type="button" class="${cls}" data-d="${s}" aria-label="${label}" aria-pressed="${inR}"${past || bk || tooLong ? " disabled" : ""}>${d}</button>`;
    }
    return `<div class="cal-m"><h4>${title}</h4><div class="cal-w">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(x => `<span>${x}</span>`).join("")}</div><div class="cal-g">${cells}</div></div>`;
  }
  function renderCal() {
    const range = rangeOf();
    const idx = cal.y * 12 + cal.m, cur = +todayIso.slice(0, 4) * 12 + (+todayIso.slice(5, 7) - 1);
    $("#cal").innerHTML = `<div class="cal-nav">
      <button type="button" class="bk-link" data-cal="-1" aria-label="Previous month"${idx <= cur ? " disabled" : ""}>&larr; Earlier</button>
      <button type="button" class="bk-link" data-cal="1" aria-label="Next month"${idx >= cur + 10 ? " disabled" : ""}>Later &rarr;</button></div>
      <div class="cal-months">${monthHtml(cal.y, cal.m, range)}${monthHtml(cal.y, cal.m + 1, range)}</div>
      <p class="cal-key"><span><i class="cal-dot x"></i>Booked</span><span><i class="cal-dot s"></i>Your dates</span></p>`;
  }
  // Returns true when the chosen dates are all free. Also updates the message under the calendar.
  function checkRange() {
    const help = $("#cal-help");
    if (!cal.start) { help.textContent = `Choose your first day on the calendar. Choose a later day for a range of up to ${P.maxDays} days, or continue with one day.`; return false; }
    const bad = conflicts(), n = daysWanted(), end = addDays(cal.start, n - 1);
    if (bad.length) {
      help.textContent = `Not available: ${bad.map(short).join(", ")}. Please choose a different date range.`;
      help.className = "small error";
      return false;
    }
    help.className = "small muted";
    help.textContent = n > 1
      ? `${n} days: ${nice(cal.start)} to ${nice(end)}. These days are free.`
      : `1 day: ${nice(cal.start)}. ${cal.end ? "This day is free." : "Choose a later day to extend your hire, or continue with one day."}`;
    return true;
  }
  async function loadAvailability() {
    const add = (a, b) => { const e = b && b >= a ? b : a; for (let d = a, i = 0; d <= e && i < 800; d = addDays(d, 1), i++) blocked.add(d); };
    const normalizeDate = value => {
      const date = value.replace(/"/g, "").trim();
      let year, month, day;
      const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date);
      if (isoDate) {
        [, year, month, day] = isoDate;
      } else {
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
        $("#cal-help").textContent = "We could not load live availability. Choose your dates and we will confirm them when we reply.";
      }
    }
    renderCal();
    if (cal.start) checkRange();
  }
  $("#cal").addEventListener("click", e => {
    const nav = e.target.closest("[data-cal]"), day = e.target.closest("[data-d]");
    if (nav && !nav.disabled) {
      const d = new Date(Date.UTC(cal.y, cal.m + +nav.dataset.cal, 1));
      cal.y = d.getUTCFullYear(); cal.m = d.getUTCMonth(); renderCal();
    } else if (day && !day.disabled) {
      const selectedDate = day.dataset.d;
      if (!cal.start || cal.end || selectedDate < cal.start) {
        cal.start = selectedDate;
        cal.end = "";
      } else {
        cal.end = selectedDate;
      }
      $("#d-date").value = cal.start;
      const lastDay = cal.end || cal.start;
      $("#d-days").value = String(Math.round((Date.parse(lastDay + "T00:00:00Z") - Date.parse(cal.start + "T00:00:00Z")) / 86400000) + 1);
      renderCal(); checkRange();
    }
  });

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
  sync();
  renderCal();
  loadAvailability();
  /* ----- chauffeur pickup suggestions (Geoapify) ----- */
  const pickup = $("#d-pickup");
  const pickupList = $("#d-pickup-suggestions");
  const pickupStatus = $("#d-pickup-suggestions-status");
  let pickupTimer, pickupRequest = 0, pickupResults = [], pickupActive = -1;
  const closePickupSuggestions = () => {
    clearTimeout(pickupTimer);
    pickupRequest++;
    pickupResults = [];
    pickupList.hidden = true;
    pickup.setAttribute("aria-expanded", "false");
    pickup.removeAttribute("aria-activedescendant");
    pickupActive = -1;
  };
  function showPickupSuggestions(features) {
    pickupResults = features;
    pickupActive = -1;
    pickupList.innerHTML = features.map((feature, i) =>
      `<button type="button" class="bk-suggestion" role="option" id="d-pickup-option-${i}" aria-selected="false" data-index="${i}">${esc(feature.properties.formatted)}</button>`
    ).join("");
    pickupList.hidden = features.length === 0;
    pickup.setAttribute("aria-expanded", String(features.length > 0));
  }
  function selectPickupSuggestion(index) {
    const feature = pickupResults[index];
    if (!feature) return;
    const address = feature.properties.formatted;
    const coordinates = feature.geometry && feature.geometry.coordinates;
    if (!address || !validCoordinates(coordinates)) {
      pickupStatus.textContent = "We could not use that suggestion. Enter your address manually.";
      pickupStatus.hidden = false;
      closePickupSuggestions();
      return;
    }
    pickup.value = address;
    cache[address] = [coordinates[0], coordinates[1]];
    pickupStatus.textContent = "";
    pickupStatus.hidden = true;
    closePickupSuggestions();
  }
  if (hasGeoapifyKey) {
    root.addEventListener("input", e => {
      if (e.target !== pickup) return;
      clearTimeout(pickupTimer);
      const request = ++pickupRequest;
      const query = pickup.value.trim();
      showPickupSuggestions([]);
      if (query.length < 2) {
        pickupStatus.textContent = "";
        pickupStatus.hidden = true;
        return;
      }
      pickupStatus.textContent = "";
      pickupStatus.hidden = true;
      pickupTimer = setTimeout(async () => {
        try {
          const response = await fetch(geoapifyUrl("autocomplete", query, 5));
          if (!response.ok) throw new Error(`Geoapify returned HTTP ${response.status}.`);
          const data = await response.json();
          if (request !== pickupRequest) return;
          const features = (data.features || []).filter(feature =>
            feature.properties && feature.properties.formatted &&
            Array.isArray(feature.geometry && feature.geometry.coordinates)
          );
          showPickupSuggestions(features);
          if (!features.length) {
            pickupStatus.textContent = "No address suggestions found. You can still enter the address manually.";
            pickupStatus.hidden = false;
          }
        } catch (error) {
          if (request !== pickupRequest) return;
          console.error("Could not load Geoapify pickup suggestions:", error);
          showPickupSuggestions([]);
          pickupStatus.textContent = "Address suggestions are unavailable. You can still enter your address manually.";
          pickupStatus.hidden = false;
        }
      }, 400);
    });
    pickup.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!pickupResults.length) return;
        e.preventDefault();
        pickupActive = pickupActive < 0
          ? (e.key === "ArrowDown" ? 0 : pickupResults.length - 1)
          : (pickupActive + (e.key === "ArrowDown" ? 1 : -1) + pickupResults.length) % pickupResults.length;
        const options = $$(".bk-suggestion", pickupList);
        options.forEach((option, i) => option.setAttribute("aria-selected", String(i === pickupActive)));
        pickup.setAttribute("aria-activedescendant", `d-pickup-option-${pickupActive}`);
        options[pickupActive].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" && pickupActive >= 0) {
        e.preventDefault();
        selectPickupSuggestion(pickupActive);
      } else if (e.key === "Escape") {
        closePickupSuggestions();
      }
    });
    pickupList.addEventListener("mousedown", e => e.preventDefault());
    pickupList.addEventListener("click", e => {
      const option = e.target.closest("[data-index]");
      if (option) selectPickupSuggestion(+option.dataset.index);
    });
    document.addEventListener("pointerdown", e => {
      if (!e.target.closest(".bk-autocomplete")) closePickupSuggestions();
    });
  }

  /* ----- address suggestions and geocoding (Geoapify) ----- */
  const addressTimers = new WeakMap(), addressRequests = new WeakMap();
  root.addEventListener("input", e => {
    const el = e.target;
    if (!hasGeoapifyKey || !el.matches("[data-addr]") || el.readOnly || el === pickup) return;
    clearTimeout(addressTimers.get(el));
    const request = (addressRequests.get(el) || 0) + 1;
    addressRequests.set(el, request);
    const query = el.value.trim();
    const list = document.getElementById(el.getAttribute("list"));
    if (!list) return;
    if (query.length < 2) {
      list.innerHTML = "";
      return;
    }
    addressTimers.set(el, setTimeout(async () => {
      try {
        const response = await fetch(geoapifyUrl("autocomplete", query, 5));
        if (!response.ok) throw new Error(`Geoapify returned HTTP ${response.status}.`);
        const data = await response.json();
        if (addressRequests.get(el) !== request) return;
        const features = (data.features || []).filter(feature =>
          feature.properties && feature.properties.formatted &&
          validCoordinates(feature.geometry && feature.geometry.coordinates)
        );
        list.innerHTML = features.map(feature => {
          const label = feature.properties.formatted;
          cache[label] = feature.geometry.coordinates;
          return `<option value="${esc(label)}">`;
        }).join("");
      } catch (error) {
        if (addressRequests.get(el) !== request) return;
        console.error("Could not load Geoapify address suggestions:", error);
        list.innerHTML = "";
      }
    }, 400));
  });
  async function coord(address) {
    const v = address.trim();
    if (v === AIRPORT.label) return AIRPORT.c;
    const cached = cache[v];
    if (validCoordinates(cached)) return cached;
    if (!hasGeoapifyKey) throw new Error("Address lookup is unavailable. Please contact us for a quote.");
    let r;
    try {
      r = await fetch(geoapifyUrl("search", v, 1));
    } catch (error) {
      console.error("Could not reach Geoapify address lookup:", error);
      throw new Error("We could not reach address lookup. Check the Geoapify key, its allowed domains, and your connection.");
    }
    if (!r.ok) throw new Error(`Address lookup failed (Geoapify HTTP ${r.status}).`);
    const j = await r.json();
    if (!j.features || !j.features.length) throw new Error(`We could not find "${v}". Try adding the suburb.`);
    const coordinates = j.features[0].geometry.coordinates;
    if (!validCoordinates(coordinates)) throw new Error(`We could not use the location found for "${v}". Try another address.`);
    return (cache[v] = coordinates);
  }
  async function route(coords) {
    let r;
    try {
      r = await fetch("https://api.heigit.org/openrouteservice/v2/directions/driving-car", { method: "POST", headers: { Authorization: P.orsKey, "Content-Type": "application/json" }, body: JSON.stringify({ coordinates: coords }) });
    } catch (error) {
      console.error("Could not reach OpenRouteService directions:", error);
      throw new Error("We could not reach OpenRouteService to calculate the route. Check the ORS key, quota, and your connection.");
    }
    const j = await r.json();
    if (!r.ok || !j.routes || !j.routes.length) throw new Error("We could not work out the route. Please check the addresses.");
    const s = j.routes[0].summary;
    return { km: s.distance / 1000, min: s.duration / 60 };
  }

  /* ----- quote ----- */
  form.addEventListener("submit", async e => {
    e.preventDefault();
    err.hidden = true;
    if (!hasKey) {
      err.textContent = "Automatic route pricing is not configured yet. Please contact us for a quote.";
      err.hidden = false;
      return;
    }
    const isDay = state.tab === "day";
    if (isDay) {
      if (!cal.start) { err.textContent = "Please choose your first day on the calendar."; err.hidden = false; return; }
      if (!checkRange()) { err.textContent = "Some of those days are already booked. Please choose a different date range."; err.hidden = false; return; }
      if (!$("#d-pickup").value.trim()) {
        err.textContent = "Enter a pick-up address.";
        err.hidden = false;
        return;
      }
    }
    if (!form.reportValidity()) return;
    const btn = $(".bk-go");
    btn.disabled = true; btn.textContent = "Working it out…";
    try {
      const v = id => ($("#" + id) || {}).value || "";
      const d = isDay
        ? { type: "day", date: v("d-date"), days: +v("d-days"), time: v("d-time"), hours: +v("d-hours"), guests: v("d-guests"), bags: v("d-bags"), pickup: v("d-pickup"), stops: $$("#bk-stops input").map(i => i.value), end: v("d-end").trim() || "Return to pick-up", endAddress: v("d-end").trim() || v("d-pickup") }
        : { type: "transfer", date: v("t-date"), time: v("t-time"), guests: v("t-guests"), bags: v("t-bags"), from: v("t-from"), to: v("t-to"), dir: state.dir, ret: form.elements.trip.value === "return", rdate: v("r-date"), rtime: v("r-time") };
      if (isDay) d.endDate = addDays(d.date, d.days - 1);
      else {
        const taken = [d.date, d.ret ? d.rdate : ""].filter(x => x && blocked.has(x));
        if (taken.length) throw new Error(`The vehicle is already booked on ${taken.map(short).join(" and ")}, so we cannot take a transfer then. Please choose another date.`);
      }
      const addresses = isDay
        ? [P.chauffeurBase, d.pickup, ...d.stops, d.endAddress, P.chauffeurBase]
        : [d.from, d.to];
      if (isDay && (!P.chauffeurBase || !P.chauffeurBase.trim())) {
        throw new Error("The chauffeur base location is not configured. Please contact us for a quote.");
      }
      d.route = isDay ? [d.pickup, ...d.stops, d.endAddress] : [];
      const coords = []; for (const address of addresses) coords.push(await coord(address));
      const { km, min } = await route(coords);
      const totalKm = isDay ? km * d.days : km;
      const q = isDay
        ? window.priceDay({ km: totalKm, driveMin: min, stops: d.stops.length, hours: d.hours, time: d.time, days: d.days })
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
      const distance = d.days > 1
        ? `Calculated distance: ${d.routeKm.toFixed(1)} km per day × ${d.days} days = ${(d.routeKm * d.days).toFixed(1)} km total`
        : `Calculated distance: ${d.routeKm.toFixed(1)} km`;
      return [`Chauffeur by the day`, `Date: ${when}, pick-up at ${d.time}, ${d.hours} hours${d.days > 1 ? " per day" : ""}`, `Generated route${d.days > 1 ? " (repeated daily)" : ""}: ${d.route.join(" → ")}`, distance, `Pick-up: ${d.pickup}`, ...d.stops.map((s, i) => `Stop ${i + 1}: ${s}`), `Finish: ${d.end}`, `Guests: ${d.guests}, bags: ${d.bags}`];
    }
    return [`Airport transfer (${d.ret ? "return" : "one way"})`, `From: ${d.from}`, `To: ${d.to}`, `Date: ${nice(d.date)} at ${d.time}`, ...(d.ret ? [`Return: ${nice(d.rdate)} at ${d.rtime}`] : []), `Guests: ${d.guests}, bags: ${d.bags}`];
  }
  function showResult(d, q, km, min) {
    if (d.type === "day") d.routeKm = km;
    const it = itinerary(d);
    const hrs = Math.floor(min / 60), mins = Math.round(min % 60);
    const body = q.needsQuote
      ? `<p class="note">${esc(q.reason)} Send the request below and we will reply with a price.</p>`
      : `<p class="muted small">${d.type === "day" ? `Daily route driving time about ${hrs ? hrs + " h " : ""}${mins} min.` : `Driving distance about ${Math.ceil(km)} km, about ${hrs ? hrs + " h " : ""}${mins} min of driving.`}${q.hoursRaised ? ` We raised your booking to ${q.billedHours} hours because the route needs that long.` : ""}</p>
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
        <p class="small muted">If you have not received a reply, please check your spam or junk email folder.</p>
        <p class="note small">Your dates are only reserved once your payment has reached our account. Until then another client may take them.</p><div class="actions">${waBtn}${emailBtn}</div>`;
      f.hidden = true;
    } catch (x) {
      console.error("Booking request failed:", x);
      st.innerHTML = `<p class="error" role="alert">We could not send your request. Please try again, or send it by WhatsApp or email instead.</p><div class="actions">${waBtn}${emailBtn}</div>`;
      b.disabled = false;
    }
  }
})();
