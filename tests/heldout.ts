import type { Sample } from "./samples";

/**
 * Written after the rules were finished, to see how they do on text they were not tuned for.
 * First-run results are in docs/TESTING.md. The misses were then fixed, so these are now regression tests.
 */
export const heldout: Sample[] = [
  { name: "tuition centre", text: "Hello, I need an app for my tuition centre. Teachers should upload homework and parents should see marks. Launch by 10 June 2027. I have around 50k. It should be user friendly.", confirmed: ["App", "Deadline: 10 June 2027", "For the client’s tuition centre"], unclear: ["50k", "user friendly"], missing: ["platform", "done", "content"] },
  { name: "wedding invite", text: "Looking for a wedding invitation video, 2 minutes, in Malayalam and English. We'll give the photos and song. Need it before 14 April. Something elegant.", confirmed: ["Video", "Language: Malayalam and English", "Client will give the photos and song", "Deadline: before 14 April"], unclear: ["elegant"], missing: ["budget", "done"] },
  { name: "restaurant site", text: "website for our restaurant, 4 pages. table booking, menu, google map. no online ordering. colours black and gold theme. budget 25000", confirmed: ["Website", "Size: 4 pages", "Online booking", "Menu page", "Map", "Not wanted: online ordering", "Colours: black and gold", "Budget: 25000"], missing: ["deadline", "content", "done"] },
  { name: "client portal", text: "We're a CA firm. Build us a client portal where clients can upload documents and download returns. Must be secure. Go live in 2 months.", confirmed: ["Client portal", "Clients can upload documents", "Clients can download returns"], unclear: ["secure", "in 2 months"], missing: ["budget", "done"] },
  { name: "logo only", text: "Logo for a new coffee brand called Kaapi House. Give 3 concepts and 2 revisions. PNG and SVG files. Prefer earthy tones, maybe brown. Payment ₹5,000.", confirmed: ["Logo", "Size: 3 concepts", "Revisions: 2"], missing: ["deadline"], notConfirmed: ["Online payments"] },
  { name: "vague founder", text: "I have an idea for a startup, kind of like Uber but for laundry. Need an MVP quickly to show investors. Can discuss budget.", unclear: ["quickly"], missing: ["platform", "done"], notConfirmed: ["Budget: discuss"] },
  { name: "store migration", text: "Move our store from Wix to Shopify. About 200 products. Keep the same design. Our developer will handle the domain. Deadline 5th May, fixed.", confirmed: ["Deadline: 5th May", "Client’s developer will handle the domain"], unclear: ["200 products"], missing: ["budget", "done"] },
  { name: "event poster", text: "Need 2 posters for our college fest, A3 size, print ready PDF by 9 Jan. Text is attached. Make it colourful and attractive!", confirmed: ["Poster", "Deadline: 9 Jan", "For the client’s college fest"], unclear: ["attractive"], missing: ["budget", "done"] },
];
