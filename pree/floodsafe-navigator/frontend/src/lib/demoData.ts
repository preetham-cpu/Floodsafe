import { BootstrapSchema } from "./schemas";

const now = "2026-12-12T10:00:00Z";
export const demoSnapshot = BootstrapSchema.parse({
  nodes: [
    { id: "hubballi_bus", name: "Old Bus Stand", lat: 15.347, lng: 75.137 },
    { id: "koppikar", name: "Koppikar Road", lat: 15.3502, lng: 75.133 },
    { id: "station", name: "Hubballi Railway Station", lat: 15.361, lng: 75.124 },
    { id: "hosur", name: "Hosur Cross", lat: 15.3562, lng: 75.1415 },
    { id: "bvb", name: "BVB Campus", lat: 15.372, lng: 75.123 },
    { id: "vidyanagar", name: "Vidya Nagar", lat: 15.369, lng: 75.132 },
    { id: "university", name: "Karnataka University Dharwad", lat: 15.458, lng: 75.007 },
    { id: "dharwad_bus", name: "Dharwad New Bus Stand", lat: 15.462, lng: 75.008 },
    { id: "navanagar", name: "Navanagar", lat: 15.36, lng: 75.086 },
    { id: "gokul", name: "Gokul Road", lat: 15.366, lng: 75.107 },
    { id: "rayapur", name: "Rayapur", lat: 15.445, lng: 75.013 },
    { id: "old_dharwad", name: "Dharwad Jubilee Circle", lat: 15.458, lng: 75.01 },
  ],
  edges: [
    ["hubballi_bus", "koppikar"], ["hubballi_bus", "hosur"], ["koppikar", "station"],
    ["station", "bvb"], ["station", "vidyanagar"], ["hosur", "vidyanagar"],
    ["vidyanagar", "bvb"], ["vidyanagar", "gokul"], ["gokul", "navanagar"],
    ["gokul", "rayapur"], ["rayapur", "old_dharwad"], ["old_dharwad", "university"],
    ["old_dharwad", "dharwad_bus"], ["university", "dharwad_bus"], ["navanagar", "rayapur"],
  ].map(([source_id, target_id]) => {
    const a = [
      ["hubballi_bus", 15.347, 75.137], ["koppikar", 15.3502, 75.133], ["station", 15.361, 75.124],
      ["hosur", 15.3562, 75.1415], ["bvb", 15.372, 75.123], ["vidyanagar", 15.369, 75.132],
      ["university", 15.458, 75.007], ["dharwad_bus", 15.462, 75.008], ["navanagar", 15.36, 75.086],
      ["gokul", 15.366, 75.107], ["rayapur", 15.445, 75.013], ["old_dharwad", 15.458, 75.01],
    ].find(([id]) => id === source_id)!;
    const b = [
      ["hubballi_bus", 15.347, 75.137], ["koppikar", 15.3502, 75.133], ["station", 15.361, 75.124],
      ["hosur", 15.3562, 75.1415], ["bvb", 15.372, 75.123], ["vidyanagar", 15.369, 75.132],
      ["university", 15.458, 75.007], ["dharwad_bus", 15.462, 75.008], ["navanagar", 15.36, 75.086],
      ["gokul", 15.366, 75.107], ["rayapur", 15.445, 75.013], ["old_dharwad", 15.458, 75.01],
    ].find(([id]) => id === target_id)!;
    return { source_id, target_id, distance_m: Math.hypot(Number(a[1]) - Number(b[1]), Number(a[2]) - Number(b[2])) * 111_000, pedestrian: true, vehicle: true };
  }),
  shelters: [
    ["s1", "KLE Society's S. Nijalingappa College", "Vidya Nagar, Hubballi", 15.3678, 75.1302, 180, 76, true, "0836-2372727"],
    ["s2", "BVB Engineering College Hall", "Vidya Nagar, Hubballi", 15.3725, 75.1235, 220, 130, true, "0836-2378555"],
    ["s3", "Hubballi-Dharwad Municipal School", "Hosur, Hubballi", 15.3548, 75.143, 140, 62, true, "0836-2213888"],
    ["s4", "Karnataka University Community Hall", "Pavate Nagar, Dharwad", 15.4588, 75.0065, 260, 145, true, "0836-2215310"],
    ["s5", "Government High School", "Navanagar, Hubballi", 15.362, 75.0875, 120, 41, false, "0836-2213888"],
    ["s6", "Dharwad New Bus Stand Relief Centre", "Dharwad", 15.4623, 75.0084, 160, 95, true, "0836-2213888"],
  ].map(([id, name, address, lat, lng, capacity, occupied, accessible, contact]) => ({
    id, name, address, lat, lng, capacity, occupied, accessible, contact, available: Number(capacity) - Number(occupied),
  })),
  hazards: [
    ["flood", "Waterlogging reported near the underpass; avoid low-lying lane.", 15.35, 75.1372, 4],
    ["blocked_road", "Tree debris partially blocking the road.", 15.36, 75.126, 3],
    ["flood", "Standing water at the junction, passable only on foot.", 15.366, 75.135, 3],
    ["blocked_road", "Road closure reported near Gokul Road.", 15.366, 75.108, 4],
    ["flood", "Water rising near Rayapur; use elevated main road.", 15.444, 75.012, 5],
    ["other", "Power outage reported; shelter generator active.", 15.459, 75.009, 2],
  ].map(([kind, description, lat, lng, severity], index) => ({
    id: `hazard-demo-${index + 1}`, kind, description, lat, lng, severity, verified: true,
    reported_by: "Hubballi Control Room", created_at: now,
  })),
  emergency_contacts: {
    "Karnataka State Emergency": "112", "Hubballi-Dharwad Control Room": "0836-2213888",
    "Fire & Emergency Services": "101", Ambulance: "108", "Disaster Response": "1077",
  },
  sos: [
    { id: "sos-demo-1", name: "Meera K.", phone: "98XXXXXX12", lat: 15.352, lng: 75.139, people: 3, details: "Elderly person with family; needs transport.", status: "open", created_at: now },
    { id: "sos-demo-2", name: "Ravi H.", phone: "98XXXXXX34", lat: 15.4585, lng: 75.0102, people: 2, details: "Stranded near market; water entering ground floor.", status: "assigned", created_at: now },
  ],
  volunteers: [
    { id: "vol-demo-1", volunteer: "Asha Patil", phone: "98XXXXXX56", task: "Deliver drinking water to Hosur Cross", lat: 15.355, lng: 75.142, status: "available", created_at: now },
    { id: "vol-demo-2", volunteer: "Imran Shaikh", phone: "98XXXXXX78", task: "First aid support at Dharwad relief centre", lat: 15.462, lng: 75.0085, status: "en_route", created_at: now },
  ],
});
