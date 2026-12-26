// EDIT THIS FILE to change contact details, prices and property info.
// Items marked TODO are placeholders. Do not invent details: leave them until confirmed.
window.SITE = {
  name: "Stay & Roam", // site name, used in page titles
  domain: "https://stayandroam.org",
  whatsapp: "27671224554",          
  email: "StayAndRoam1@gmail.com",            
  phone: "+27 67 122 4554",              
  location: "Cape Town, South Africa",
  social: { Instagram: "", Facebook: "" }, // leave "" to hide a link
  // Enquiries are emailed through Web3Forms. Add the access key from web3forms.com.
  // While empty, the form hands off to WhatsApp only.
  web3formsKey: "2cdd911c-783c-4190-bad1-cc83974bdb9d",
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
      "Night pickups (22:00 to 05:00): R150",
      "Waiting time after the first free 60 minutes: suggested about R150 per hour",
      "Extra stop: suggested R100",
      "Airport parking or access fees: charged at cost"
    ]
  },

  properties: [
    { slug: "kuils-river", name: "Willow Retreat", area: "Kuils River, Cape Town",
      summary: "Welcome to The Willow Oasis, a beautifully styled two-bedroom apartment in Kuils River, Cape Town — the perfect base for relaxing, exploring the Winelands, or enjoying everything the Cape has to offer.\n\nStep inside and you'll find a warm, elegant and comfortable living space, thoughtfully decorated in soft neutral tones with natural textures and plenty of light. The spacious lounge creates a relaxing atmosphere after a day of sightseeing.\n\nThe space\nWelcome to your home away from home, a comfortable space that’s ideal for a couple with children. It has two cosy bedrooms. The main bedroom opens directly into its own en suite bathroom, and the second bedroom gives the kids a space of their own nearby.\n\nAfter a day out, the whole family can unwind in the lounge, and the fully equipped kitchen makes meals easy, from a quick breakfast to a family dinner.\n\nYou’ll have the whole property to yourselves. The en suite is reached through the main bedroom, so it works best for families happy to share the bathroom this way.",
      image: "assets/img/willow.jpg",
      imageAlt: "Lounge with a cream sofa, marble coffee table and sheer curtains at The Willow Retreat",
      accommodation: "2 bedrooms, 2 beds, 1 bath",
      gallery: [
        "assets/img/willow.jpg",
        "assets/img/willowLiving.jpg",
        "assets/img/willowMaster.jpg"
      ],
      amenities: ["Kitchen", "Wi-Fi", "Free parking on premises", "TV", "Washer", "Private patio or balcony", "Luggage dropoff allowed", "Exterior security cameras on property"],
      places: [
        { name: "Zevenwacht Wine Estate", distance: "One of the closest options — approximately 10–15 minutes by car", description: "A beautiful wine estate in Kuils River offering wine tastings, a historic Cape Dutch manor-house restaurant, picnics beside a lake and scenic vineyard surroundings.", image: "assets/img/ZevWineEstate.webp" },
        { name: "Lourensford Wine Estate", distance: "Approximately 30–40 minutes by car", description: "A picturesque wine estate in Somerset West, surrounded by mountains and vineyards. Known for wine experiences, food, coffee shops and its popular estate market and events.", image: "assets/img/LourensFord.jpg" },
        { name: "Polkadraai Strawberry Farm", distance: "Approximately 15–20 minutes", description: "A family-friendly destination where visitors can enjoy seasonal strawberry picking, outdoor activities and casual food experiences.", image: "assets/img/strawberryFarm.jpg" }
      ],
      airbnb: "https://www.airbnb.co.za/rooms/1770385009302282486" },
    { slug: "century-city", name: "Cozy Condo", area: "Century City, Cape Town",
      summary: "Welcome to the Urban Comfort Studio.\n\nWhether you’re here to discover the vibrant streets of Cape Town or simply unwind, this centrally located studio puts you steps away from the best shops, restaurants, and entertainment hotspots.\n\nInside, you’ll find a thoughtfully designed space conducive for both work and relaxation. Enjoy a comfortable workspace, a fully equipped kitchen, and a lounge area to relax in.\n\nCosy, secure, and beautifully furnished. This studio is ready to welcome you.",
      image: "assets/img/Urban.jpg",
      imagePos: "55% center", 
      imageAlt: "Studio with a wooden headboard bed and a mustard loveseat at Urban Comfort Studio",
      accommodation: "1 bedroom, 1 bed, 1 bath",
      gallery: [
        "assets/img/Urban.jpg",
        "assets/img/cozyKitchen.jpg",
        "assets/img/cozyArea.jpg"
      ],
      amenities: ["Kitchen", "Wi-Fi", "Dedicated workspace", "Free parking on premises", "TV", "Elevator", "Washer", "Free dryer – in unit", "Exterior security cameras on property"],
      airportDistance: "Approximately 20 km",
      places: [
        { name: "Canal Walk Shopping Centre", distance: "Very close — approximately 5–10 minutes by car", description: "One of Cape Town’s largest shopping destinations, featuring over 400 stores, restaurants, cafés, cinemas and family entertainment.", image: "assets/img/CanalWalk.jpg" },
        { name: "Ratanga Park", distance: "Right outside — within walking distance", description: "A beautiful green space with walking paths, open lawns, canal views and picnic spots. Great for morning walks, jogging and relaxing outdoors.", image: "assets/img/RatangaPark.jpg" },
        { name: "V&A Waterfront", distance: "15–25 minute drive", description: "One of Cape Town’s most famous tourist destinations. Enjoy waterfront restaurants, shopping, harbour cruises, the Cape Wheel, Two Oceans Aquarium and Robben Island tours.", image: "assets/img/vaWaterfront.jpg" }
      ],
      airbnb: "https://www.airbnb.co.za/rooms/1411413079916367103" }
  ],

  vehicle: [
    ["Seats", "9 passengers"], ["Engine", "2.2 diesel"],
    ["Finish", "Grey, 2026, tinted black windows"], ["Hire", "Chauffeured, driver included"]
  ]
};