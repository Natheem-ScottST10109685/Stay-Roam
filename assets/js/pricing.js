// PRICING RULES. Edit the numbers in window.PRICING to change every quote on the site.
// Amounts are in rand.
window.PRICING = {
  // Free key from openrouteservice.org (sign up, then "Request a token"). Used to find
  // addresses and measure driving distance. While empty, the form asks for a distance in km.
  orsKey: "",

  // Currencies shown as alternatives in the booking estimate.
  // Rates are indicative ZAR-to-currency conversion rates. Update them when confirmed.
  currencies: {
    ZAR: { label: "South African rand", symbol: "R", rate: 1, decimals: 0 },
    USD: { label: "US dollar", symbol: "US$", rate: 0.054, decimals: 2 },
    EUR: { label: "Euro", symbol: "\u20ac", rate: 0.050, decimals: 2 },
    GBP: { label: "British pound", symbol: "\u00a3", rate: 0.042, decimals: 2 },
    KWD: { label: "Kuwaiti dinar", symbol: "KWD ", rate: 0.0167, decimals: 3 },
    BHD: { label: "Bahraini dinar", symbol: "BHD ", rate: 0.0204, decimals: 3 }
  },

  // ---------- Chauffeur by the day ----------
  dayRate: 1500,        // The vehicle for the day, covering the included hours and km below
  driverFee: 750,       // Added to every chauffeur day because a driver always comes with the vehicle
  includedHours: 8,     // The number of hours included in the daily rate
  includedKm: 150,      // Total km driven across the whole day, all stops included
  extraHourRate: 250,   // Per hour beyond the included hours
  extraKmRate: 12,      // Per km beyond the included km
  freeStops: 2,         // Stops between pick-up and the finish that cost nothing extra
  extraStopFee: 100,    // Per stop after the free ones
  dwellMinPerStop: 30,  // Minutes allowed at each stop when working out hours needed
  maxHours: 14,         // Longer days get a custom quote
  maxKm: 400,           // Longer days get a custom quote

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
  nightTo: 5,
  avgSpeedKmh: 45       // Only used to estimate time when you type the km by hand
};

(function () {
  const P = window.PRICING;
  const isNight = t => {
    const h = parseInt(String(t).split(":")[0], 10);
    return h < P.nightTo || h >= P.nightFrom;
  };

  // Chauffeur by the day. The driver fee applies here only, not to airport transfers.
  // km = total driving distance of the whole route, driveMin = driving time in minutes,
  // stops = number of stops between pick-up and the finish, hours = hours the client chose.
  window.priceDay = function ({ km, driveMin, stops, hours, time }) {
    const k = Math.ceil(km);
    const needed = Math.ceil((driveMin + stops * P.dwellMinPerStop) / 60);
    const billed = Math.max(hours, needed);
    if (billed > P.maxHours || k > P.maxKm) {
      return { needsQuote: true, reason: "That is a long day, so we will quote it personally." };
    }
    const lines = [
      { label: `Vehicle for the day (up to ${P.includedHours} hours and ${P.includedKm} km)`, amount: P.dayRate },
      { label: "Driver (every hire is chauffeured)", amount: P.driverFee }
    ];
    const xh = Math.max(0, billed - P.includedHours);
    if (xh) lines.push({ label: `${xh} extra hour${xh > 1 ? "s" : ""}`, amount: xh * P.extraHourRate });
    const xk = Math.max(0, k - P.includedKm);
    if (xk) lines.push({ label: `${xk} extra km`, amount: Math.round((xk * P.extraKmRate) / 10) * 10 });
    const xs = Math.max(0, stops - P.freeStops);
    if (xs) lines.push({ label: `${xs} extra stop${xs > 1 ? "s" : ""}`, amount: xs * P.extraStopFee });
    if (isNight(time)) lines.push({ label: "Early or late start", amount: P.nightFee });
    const total = lines.reduce((s, l) => s + l.amount, 0);
    return { lines, total, km: k, billedHours: billed, hoursRaised: billed > hours };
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
    return { lines, total: lines.reduce((s, l) => s + l.amount, 0), km: k };
  };
})();
