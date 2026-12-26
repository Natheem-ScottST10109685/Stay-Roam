// PRICING RULES. Edit the numbers in window.PRICING to change every quote on the site.
// Amounts are in rand.
window.PRICING = {
  // OpenRouteService key for automatic driving routes via api.heigit.org.
  // Add a key from openrouteservice.org; without one, automatic quotes are unavailable.
  orsKey: "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6Ijc2YmU4YjQxYTYyNzQ0ZmRhNTczMzNlZjhhYzU0ZGMxIiwiaCI6Im11cm11cjY0In0=",
  // Optional Geoapify browser key for chauffeur pick-up suggestions.
  geoapifyApiKey: "a5ab08aa1bca439f9ca01a539506d544",
  // Optional Google Maps Places key for enhanced chauffeur pick-up suggestions.
  // Leave empty to use the standard address field and ORS lookup.
  googleMapsApiKey: "",
  avgSpeedKmh: 60,      // Used only when automatic route pricing is disabled.

  // ---------- Availability: which days the Staria is already booked ----------
  // Easiest: keep a Google Sheet (columns: start, end) and paste its published CSV link here.
  // See the README steps. Dates are inclusive: YYYY-MM-DD or DD/MM/YYYY.
  availabilityCsv: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSiU6f4vT9JYujSbG_G787KLbDLopMFjG9EqMPwZ1KfPV7oteVPhnHjMmR-6RDb71OM8Cvgw0hf3_7Q/pub?gid=0&single=true&output=csv",
  // Or type dates straight in here (used as well as the sheet):
  blockedDates: [
    // { start: "2026-12-29", end: "2027-01-01" },
  ],

  // ---------- Chauffeur by the day ----------
  chauffeurBase: "126 Neethlingshof Street, Jakarandas, Kuils River, Cape Town, South Africa",
  dayRate: 1500,        // The vehicle for the day, covering the included hours and km below
  driverFee: 750,       // Added to every chauffeur day because a driver always comes with the vehicle
  includedHours: 8,     // The number of hours included in each day
  includedKm: 150,      // Km included per day (all stops included)
  extraHourRate: 250,   // Per hour beyond the included hours
  extraKmRate: 12,      // Per km beyond the included km
  freeStops: 2,         // Stops per day between pick-up and the finish that cost nothing extra
  extraStopFee: 100,    // Per stop after the free ones
  dwellMinPerStop: 30,  // Minutes allowed at each stop when working out hours needed (one-day trips)
  maxDays: 14,          // Longer rentals get a custom quote
  maxHours: 14,         // Longer days get a custom quote
  maxKm: 400,           // Per day. Further gets a custom quote
  driverOvernightFee: 0, // Charged for each night away on trips of 2+ days. TODO: owner to decide (0 = none)

  // ---------- Airport transfers (priced by driving distance, per vehicle) ----------
  transferBands: [      // Up to this many km the price is fixed
    { upToKm: 25, price: 500 },
    { upToKm: 50, price: 750 },
    { upToKm: 80, price: 1100 }
  ],
  transferBeyondPerKm: 14, // Added per km beyond the last band
  transferMaxKm: 150,      // Longer transfers get a custom quote
  returnDiscountPct: 0,    // Discount on the second leg of a return transfer, e.g. 5

  // ---------- Both ----------
  nightFee: 150,        // Pick-up before 05:00 or from 22:00, charged per leg
  nightFrom: 22,
  nightTo: 5
};

(function () {
  const P = window.PRICING;
  const isNight = t => {
    const h = parseInt(String(t).split(":")[0], 10);
    return h < P.nightTo || h >= P.nightFrom;
  };
  const s = n => (n > 1 ? "s" : "");

  // Chauffeur by the day. The driver fee applies here only, not to airport transfers.
  // km = total driving distance of the whole trip, driveMin = driving time in minutes,
  // stops = number of stops between pick-up and the finish, hours = hours per day the client chose,
  // days = number of days hired.
  window.priceDay = function ({ km, driveMin, stops, hours, time, days = 1 }) {
    const k = Math.ceil(km);
    const needed = days === 1 ? Math.ceil((driveMin + stops * P.dwellMinPerStop) / 60) : 0;
    const billed = Math.max(hours, needed);            // hours per day
    if (billed > P.maxHours || k > P.maxKm * days || days > P.maxDays) {
      return { needsQuote: true, reason: "That is a long trip, so we will quote it personally." };
    }
    const forDays = days > 1 ? ` for ${days} days` : "";
    const perDay = days > 1 ? " per day" : "";
    const lines = [
      { label: `Vehicle${forDays} (up to ${P.includedHours} hours and ${P.includedKm} km${perDay})`, amount: P.dayRate * days },
      { label: `Driver${forDays} (every hire is chauffeured)`, amount: P.driverFee * days }
    ];
    const xh = Math.max(0, billed - P.includedHours) * days;
    if (xh) lines.push({ label: `${xh} extra hour${s(xh)} at R${P.extraHourRate}`, amount: xh * P.extraHourRate });
    const xk = Math.max(0, k - P.includedKm * days);
    if (xk) lines.push({ label: `${xk} extra km at R${P.extraKmRate}`, amount: Math.round((xk * P.extraKmRate) / 10) * 10 });
    const xs = Math.max(0, stops - P.freeStops * days);
    if (xs) lines.push({ label: `${xs} extra stop${s(xs)} at R${P.extraStopFee}`, amount: xs * P.extraStopFee });
    if (days > 1 && P.driverOvernightFee) lines.push({ label: `${days - 1} driver overnight${s(days - 1)} at R${P.driverOvernightFee}`, amount: (days - 1) * P.driverOvernightFee });
    if (isNight(time)) lines.push({ label: "Early or late start", amount: P.nightFee });
    const total = lines.reduce((t, l) => t + l.amount, 0);
    return { lines, total, km: k, billedHours: billed, hoursRaised: days === 1 && billed > hours };
  };

  // Airport transfer. legs = 1 (one way) or 2 (return). times = pick-up time of each leg.
  window.priceTransfer = function ({ km, legs, times }) {
    const k = Math.ceil(km);
    if (k > P.transferMaxKm) return { needsQuote: true, reason: "That is a long transfer, so we will quote it personally." };
    const band = P.transferBands.find(b => k <= b.upToKm);
    const last = P.transferBands[P.transferBands.length - 1];
    const oneWay = band ? band.price : last.price + Math.round(((k - last.upToKm) * P.transferBeyondPerKm) / 10) * 10;
    const lines = [{ label: `Airport transfer, about ${k} km`, amount: oneWay }];
    if (legs === 2) {
      lines.push({ label: "Return transfer", amount: oneWay });
      if (P.returnDiscountPct) lines.push({ label: `Return discount (${P.returnDiscountPct}%)`, amount: -Math.round((oneWay * P.returnDiscountPct) / 1000) * 10 });
    }
    times.slice(0, legs).forEach((t, i) => {
      if (t && isNight(t)) lines.push({ label: `Early or late pick-up${legs === 2 ? ` (trip ${i + 1})` : ""}`, amount: P.nightFee });
    });
    return { lines, total: lines.reduce((t, l) => t + l.amount, 0), km: k };
  };
})();
