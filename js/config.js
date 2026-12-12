// ─────────────────────────────────────────────────────────────
//  Sew & Sow by Matilda — settings
//  1. Paste your Firebase web config below (Firebase console →
//     Project settings → Your apps → Web app → SDK setup).
//  2. Put Matilda's WhatsApp number in STUDIO.whatsapp.
//  While apiKey is "REPLACE_ME" the app runs in DEMO MODE with
//  sample data stored only in this browser.
// ─────────────────────────────────────────────────────────────

export const firebaseConfig = {
  apiKey: "AIzaSyAuENleM-4zQAWiTIdv-W6TwTImvUqDlOs",
  authDomain: "sewandsaw.firebaseapp.com",
  projectId: "sewandsaw",
  storageBucket: "sewandsaw.firebasestorage.app",
  messagingSenderId: "511350059855",
  appId: "1:511350059855:web:31c44bdd3846d8e824cb3a"
};

export const STUDIO = {
  name: "Sew & Sow",
  owner: "Matilda",
  tagline: "Tailored with a gentle hand",
  // Matilda's WhatsApp number, international format, digits only (e.g. 26876123456)
  whatsapp: "26876000000",
  // Default country code for customer numbers typed locally (e.g. 76123456)
  countryCode: "268",
  // Currency symbol shown on prices (Eswatini lilangeni)
  currency: "E",
  // Full link to the customer portal once it's live, e.g.
  // "https://yourname.github.io/sew-and-sow/portal.html". Leave blank to auto-detect.
  portalUrl: "https://sewandsowbymatilda.github.io/sewandsawbymatilda/portal.html",
  // Contact details. Matilda can change these herself in the studio (Account → Studio details);
  // the values here are only used until she saves her own.
  email: "sewandsaw.matilda@gmail.com",
  area: "",
  hours: "",
  // Studio policies (Matilda can change these in Studio details; they also fill in the terms page).
  rushDays: 14,      // less than this many days from consultation to pickup = rush job
  rushFee: "",       // rush fee in emalangeni, e.g. 200 (blank = "a rush fee")
  depositPct: 50,    // deposit before fabric is bought or cut
  collectDays: 90,   // uncollected garments may be sold after this many days
  // Questions shown on the home page. Edit these to match how Matilda works.
  // Services shown on the website. Matilda switches these on and off herself (Prices tab → Services);
  // these are only the starting set. When a service is off, its price categories are hidden from customers.
  services: [
    { id: "made", title: "Made to measure", short: "made-to-measure clothing", ico: "scissors", on: true,
      desc: "Dresses, suits and shirts cut and sewn to your exact measurements.", categories: ["Dresses", "Suits & trousers"] },
    { id: "alterations", title: "Alterations", short: "alterations", ico: "ruler", on: false,
      desc: "Hemming, taking in, letting out. Give the clothes you love a second life.", categories: ["Alterations"] },
    { id: "traditional", title: "Traditional attire", short: "traditional attire", ico: "leaf", on: true,
      desc: "Sidvwashi, family sets and ceremony outfits, made with respect for tradition.", categories: ["Traditional attire"] },
    { id: "uniforms", title: "School uniforms", short: "school uniforms", ico: "users", on: true,
      desc: "Tunics, skirts and shirts made to fit, ready for the new school year.", categories: ["School uniforms"] },
    { id: "fittings", title: "Fittings by appointment", short: "", ico: "calendar", on: true,
      desc: "Calm, unhurried visits at a time that suits you.", categories: [] }
  ],
  // Discounts Matilda can apply to a quote. She manages these herself (Prices tab → Discounts).
  // type "percent" takes value % off the items; type "amount" takes value emalangeni off.
  discounts: [
    { id: "returning", name: "Returning client", type: "amount", value: 100, on: true },
    { id: "group", name: "Group of 5 or more", type: "percent", value: 10, on: true }
  ],
  faqs: [
    ["How long does a garment take?", "It depends on the design and how busy the season is. Most pieces need about two to three weeks, including a fitting. For weddings and events, it's best to book early."],
    ["Do I need to bring my own fabric?", "You can bring your own fabric, pay for it upfront, or book a Fabric shopping trip to choose it together with Matilda. If you're not sure what to buy, she'll tell you how much you need and what will work for your design."],
    ["How do fittings work?", "Matilda takes your measurements first. Then there's usually one fitting before the final finish, so everything sits just right. You can request a time in the customer portal."],
    // A 3rd item ties a question to a service; the 4th is the answer shown while that service is switched off.
    ["Do you do alterations?", "Yes. Hemming, taking in, letting out, zips and sleeves. See the price list above.", "alterations",
     "Not at the moment. Matilda is focusing on made-to-measure work, but message her if you'd like to ask."],
    ["How do I get in touch?", "The easiest way is WhatsApp. Tap any WhatsApp button on this page and your message will be ready to send."]
  ]
};

export const DEMO_MODE = !firebaseConfig.apiKey || firebaseConfig.apiKey === "REPLACE_ME";
