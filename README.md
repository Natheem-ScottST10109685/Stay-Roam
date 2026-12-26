# Cape Town Stays, Chauffeured Hire & Airport Transfers Website

A static website built with plain HTML, CSS and JavaScript. It promotes two Airbnb stays, a chauffeured Hyundai Staria (9-seater, 2.2 diesel, grey, 2026) and airport transfers from Cape Town International.

No build step and no installs are needed.

## Preview it

1. Open this folder in Visual Studio Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**.

You can also double-click `index.html` to open it in a browser.

## Folder structure

```
index.html              Home
stays.html              Both stays
property.html           Detail page for each stay (property.html?p=kuils-river)
vehicle-hire.html       Chauffeured Staria hire
airport-transfers.html  Transfer prices and how it works
book.html               Instant transfer and chauffeur estimates
about.html              About the business
contact.html            Enquiry form
faq.html                Frequently asked questions
privacy.html            Privacy policy (draft)
terms.html              Terms and conditions (draft)
assets/
  css/styles.css        All styling and brand colours
  js/config.js          Business details, prices, properties (edit this most)
  js/main.js            Header, footer, prices, enquiry form logic
  js/pricing.js         Transfer and chauffeur quote rules
  js/booking.js         Booking estimate and request form
```

## Change your details

Open `assets/js/config.js` and update:

| Setting | What it does |
|---|---|
| `name` | Business name in the header, footer and WhatsApp messages |
| `whatsapp` | Number in international format with no `+` or spaces, e.g. `27821234567` |
| `email`, `phone` | Shown in the footer and on the contact page |
| `social` | Add a URL to show a link, leave `""` to hide it |
| `pricing` | Day hire with driver and the airport transfer bands |
| `properties` | Names, areas, summaries and Airbnb links |
| `testimonials` | Genuine reviews only. The section stays hidden while this is empty |
| `formEndpoint` | Where enquiries are emailed (see below) |

Anything marked `TODO` is a placeholder. Do not invent details such as amenities, reviews or specifications. Leave them until they are confirmed.

Note: the homepage says transfers start "from R500" in `index.html`. If you change the first transfer price, update that sentence too.

## Receive enquiries by email

1. Create a free form on [Formspree](https://formspree.io) or [Web3Forms](https://web3forms.com).
2. Paste the form URL into `formEndpoint` in `config.js`.
3. Submit a test enquiry and check your inbox.

While `formEndpoint` is empty, the form does not email anything. After the customer submits, it shows a reference number and a **Send this on WhatsApp** button with the details pre-filled.

## Add photos

Photos currently show as green placeholder blocks. To replace one, swap the placeholder `div` for an image:

```html
<img src="assets/img/staria-front.jpg" alt="Grey Hyundai Staria parked outside a guesthouse" loading="lazy" width="1200" height="800">
```

Create an `assets/img` folder, use compressed JPG or WebP files, and always write a meaningful `alt` description.

## Change the look

Brand colours and fonts are at the top of `assets/css/styles.css`:

- Forest Green `#173B35`, Warm Ivory `#F5F0E6`, Champagne Gold `#C5A46D`, Charcoal `#292D2B`
- Headings: Cormorant Garamond. Body: Manrope.

## Before you go live

- [ ] Replace the placeholder business name, WhatsApp number, email and phone
- [ ] Add real photos of both stays and the Staria
- [ ] Verify guests, bedrooms, beds, bathrooms and amenities from each Airbnb listing and add them to `property.html`
- [ ] Confirm the Staria's luggage capacity and features on `vehicle-hire.html`
- [ ] Confirm all prices, including hours and km included in day hire
- [ ] Set up `formEndpoint` and test the form
- [ ] Have the privacy policy and terms written or checked by a professional (the site collects personal details, so South Africa's POPIA applies)
- [ ] Add a page title and description review for each page
- [ ] Check your insurance covers paying passengers, and confirm licensing and airport pickup requirements before advertising transfers
- [ ] Test every page on a phone

## Payments and bookings

Bookings are enquiry-based. The chauffeur-by-the-day calendar reads blocked dates from `assets/js/pricing.js`, and optional Google Sheets CSV availability can be configured there. Availability is never shown as confirmed by the site. Confirm a booking only once payment has reached your account, and give each customer their enquiry reference to use as the payment reference. A screenshot of a payment is not proof that the money has arrived.

## Availability calendar

Chauffeur hires select dates directly on the calendar: choose one date for a one-day hire, or choose a start date and a later end date for multiple days. For a simple setup, add inclusive date ranges to `blockedDates` in `assets/js/pricing.js` using `YYYY-MM-DD` dates. For a Google Sheets CSV, create a sheet with `start` and `end` columns, format both as plain text, and publish the sheet as CSV. Dates can be `YYYY-MM-DD` or `DD/MM/YYYY` (ISO format is recommended). Paste the published CSV link into `availabilityCsv` in `assets/js/pricing.js` and make sure the link is publicly accessible and returns the latest CSV. The sheet and the manual ranges are both used.

## Address suggestions and automatic route pricing

All address suggestions and manual-address geocoding use Geoapify. Create an API key in the [Geoapify dashboard](https://myprojects.geoapify.com/) and set `geoapifyApiKey` in `assets/js/pricing.js`. The site uses `https://api.geoapify.com/v1/geocode/autocomplete` for suggestions and Geoapify's `/v1/geocode/search` endpoint when an address is typed manually. Both requests use `filter=countrycode:za` to restrict results to South Africa and a Cape Town proximity bias. Geoapify is used for these browser requests because the ORS geocoding requests were blocked by CORS in the browser.

This is a static site, so the Geoapify key is visible to visitors in the page's network requests. Do not put a private or unrestricted key here. In the Geoapify dashboard, configure the key's allowed domains/referrers for your published site (and local development origin if needed) and enable only the required API. If the key is missing or suggestions cannot be loaded, customers can still enter a chauffeur pick-up address manually.

OpenRouteService is still required for automatic route distances and estimates. Set its key in `orsKey` in `assets/js/pricing.js`; directions use `https://api.heigit.org/openrouteservice/v2/directions/driving-car` for multi-stop and return routes. This is the current HeiGIT host replacing the deprecated `api.openrouteservice.org` domain; existing ORS keys are supported by the new host. If the Geoapify key is missing or unavailable, customers can still enter addresses manually, but automatic address lookup and estimates will not work; contact us for a quote. If the ORS key is missing, address suggestions and geocoding still work, but automatic route prices cannot be calculated.

Chauffeur-by-the-day routes start and finish at `chauffeurBase` in `assets/js/pricing.js`. The estimate includes the route from the base to the pick-up, through any stops, to the finish location (or back to the pick-up when no finish is entered), and back to the base. Multi-day hires repeat this daily route and calculate distance across all hired days. The generated route and calculated kilometres are shown in the estimate and booking request.

## Publishing

Any static host works, for example Netlify, Cloudflare Pages, GitHub Pages or a standard web host. Upload the whole folder and point `stayandroam.org` at it. The canonical URLs in the HTML pages use `https://stayandroam.org`.

## Known limitations

- The navigation and footer are added by JavaScript (`main.js`). They do not appear if JavaScript is off, and search engines see less of them. For better search rankings later, copy the header and footer markup directly into each page.
- `property.html` serves both stays using `?p=` in the address. Separate pages per stay would be better for search engines.
- The site has no backend, instant holds, payment processing or admin dashboard. Blocked dates are cross-referenced manually after payment arrives.

## Ideas for later

- Online payments (PayFast, Yoco or Ozow)
- Automatic availability holds and expiry
- Automatic flight tracking through a flight-data API (check licensing terms first)
- An admin dashboard for enquiries and prices
- Structured data (JSON-LD), a sitemap and `robots.txt` for search engines
