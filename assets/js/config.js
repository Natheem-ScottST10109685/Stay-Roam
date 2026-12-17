// EDIT THIS FILE to change contact details, prices and property info.
// Items marked TODO are placeholders. Do not invent details: leave them until confirmed.
window.SITE = {
  name: "Stay & Roam", // site name, used in page titles
  whatsapp: "27671224554",          
  email: "natheemscott99@gmail.com",            
  phone: "+27 67 122 4554",              
  location: "Cape Town, South Africa",
  social: { Instagram: "", Facebook: "" }, // leave "" to hide a link
  // Where enquiries are emailed. Create a free form at formspree.io or web3forms.com
  // and paste its URL here. While empty, the form hands off to WhatsApp only.
  formEndpoint: "",
  // Add genuine reviews only: { quote: "", name: "", source: "Airbnb" }
  testimonials: [],

  pricing: {
    dayHireWithDriver: 2250, // R1,500 day rate + R750 driver. TODO: owner to confirm
    // Airport transfer bands, per vehicle (up to 9 passengers). TODO: owner to confirm all
    transfers: [
      { band: "Up to 25 km", examples: "CBD, Waterfront, Sea Point", price: 500 },
      { band: "25 to 50 km", examples: "Constantia, Century City, Stellenbosch, Somerset West", price: 750 },
      { band: "50 to 80 km", examples: "Franschhoek, Paarl, Simon's Town, Gordon's Bay", price: 1100 },
      { band: "80 km and over", examples: "Hermanus, Cape Point, Winelands loops", price: null }
    ],
    extras: [
      "Night pickups (about 22:00 to 05:00): suggested +R100 to R150",
      "Waiting time after the first free 60 minutes: suggested about R150 per hour",
      "Extra stop: suggested R100",
      "Airport parking or access fees: charged at cost"
    ]
  },

  properties: [
    { slug: "kuils-river", name: "Kuils River Stay", area: "Kuils River, Cape Town",
      summary: "A comfortable base in Kuils River. Photos and full details coming soon.",
      image: "imgs/willow.jpg",
      imageAlt: "Lounge with a cream sofa, marble coffee table and sheer curtains at The Willow Retreat",
      airbnb: "https://www.airbnb.co.za/rooms/1770385009302282486" },
    { slug: "century-city", name: "Century City Stay", area: "Century City, Cape Town",
      summary: "A convenient stay in Century City. Photos and full details coming soon.",
      image: "imgs/Urban.jpg",
      imagePos: "55% center", // which part of the photo stays visible when cropped
      imageAlt: "Studio with a wooden headboard bed and a mustard loveseat at Urban Comfort Studio",
      airbnb: "https://www.airbnb.co.za/rooms/1411413079916367103" }
  ],

  vehicle: [
    ["Seats", "9 passengers"], ["Engine", "2.2 diesel"],
    ["Finish", "Grey, 2026, tinted black windows"], ["Hire", "Chauffeured, driver included"]
  ]
};