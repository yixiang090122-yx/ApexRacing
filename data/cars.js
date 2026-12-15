const CARS = [
  // The King of the Road
  { id: 'perodua-myvi', name: 'Perodua Myvi', hp: 102, zeroToSixty: 9.5, topSpeedMph: 115, transmission: 'automatic', gears: 4, hasBodykit: true, price: 1200, color: '#f8fafc', category: 'King of the Road' },

  // Original 11
  { id: 'civic-type-r', name: 'Honda Civic Type R', hp: 315, zeroToSixty: 4.9, topSpeedMph: 171, transmission: 'manual', gears: 6, hasBodykit: true, price: 2000, color: '#e11d48', category: 'Hot Hatch' },
  { id: 'mazda-miata', name: 'Mazda MX-5 Miata', hp: 181, zeroToSixty: 5.7, topSpeedMph: 140, transmission: 'manual', gears: 6, hasBodykit: true, price: 1500, color: '#ef4444', category: 'Roadster' },
  { id: 'mustang-gt', name: 'Ford Mustang GT', hp: 480, zeroToSixty: 4.2, topSpeedMph: 155, transmission: 'manual', gears: 6, hasBodykit: true, price: 3800, color: '#2563eb', category: 'Muscle' },
  { id: 'toyota-supra', name: 'Toyota GR Supra', hp: 382, zeroToSixty: 3.9, topSpeedMph: 155, transmission: 'automatic', gears: 8, hasBodykit: true, price: 4500, color: '#f97316', category: 'Sports Coupe' },
  { id: 'tesla-model-3', name: 'Tesla Model 3 Performance', hp: 510, zeroToSixty: 2.9, topSpeedMph: 163, transmission: 'automatic', gears: 1, hasBodykit: false, price: 4800, color: '#e2e8f0', category: 'Electric' },
  { id: 'bmw-m4', name: 'BMW M4 Competition', hp: 473, zeroToSixty: 3.8, topSpeedMph: 180, transmission: 'automatic', gears: 8, hasBodykit: true, price: 5500, color: '#10b981', category: 'Sports Coupe' },
  { id: 'mercedes-amg', name: 'Mercedes-AMG C63', hp: 469, zeroToSixty: 3.8, topSpeedMph: 180, transmission: 'automatic', gears: 9, hasBodykit: true, price: 5800, color: '#64748b', category: 'Sports Sedan' },
  { id: 'nissan-gtr', name: 'Nissan GT-R', hp: 565, zeroToSixty: 2.9, topSpeedMph: 196, transmission: 'automatic', gears: 6, hasBodykit: true, price: 7200, color: '#3b82f6', category: 'Supercar' },
  { id: 'acura-nsx', name: 'Acura NSX', hp: 573, zeroToSixty: 2.9, topSpeedMph: 191, transmission: 'automatic', gears: 9, hasBodykit: true, price: 7500, color: '#dc2626', category: 'Supercar' },
  { id: 'porsche-911-gt3', name: 'Porsche 911 GT3', hp: 502, zeroToSixty: 3.2, topSpeedMph: 198, transmission: 'automatic', gears: 7, hasBodykit: false, price: 8500, color: '#eab308', category: 'Track' },
  { id: 'lamborghini-huracan', name: 'Lamborghini Huracán', hp: 631, zeroToSixty: 2.5, topSpeedMph: 202, transmission: 'automatic', gears: 7, hasBodykit: true, price: 11000, color: '#84cc16', category: 'Exotic' },

  // 21 Additional Cars (Total: 32)
  { id: 'subaru-wrx-sti', name: 'Subaru WRX STI', hp: 310, zeroToSixty: 4.6, topSpeedMph: 159, transmission: 'manual', gears: 6, hasBodykit: true, price: 2400, color: '#1d4ed8', category: 'Rally Sedan' },
  { id: 'vw-golf-r', name: 'Volkswagen Golf R', hp: 315, zeroToSixty: 4.5, topSpeedMph: 155, transmission: 'automatic', gears: 7, hasBodykit: true, price: 2600, color: '#0284c7', category: 'Hot Hatch' },
  { id: 'toyota-gr86', name: 'Toyota GR86', hp: 228, zeroToSixty: 5.4, topSpeedMph: 140, transmission: 'manual', gears: 6, hasBodykit: true, price: 1800, color: '#dc2626', category: 'Sports Coupe' },
  { id: 'nissan-370z', name: 'Nissan 370Z Nismo', hp: 350, zeroToSixty: 4.8, topSpeedMph: 155, transmission: 'manual', gears: 6, hasBodykit: true, price: 2900, color: '#cbd5e1', category: 'Sports Coupe' },
  { id: 'camaro-ss', name: 'Chevrolet Camaro SS', hp: 455, zeroToSixty: 4.0, topSpeedMph: 165, transmission: 'manual', gears: 6, hasBodykit: true, price: 3900, color: '#facc15', category: 'Muscle' },
  { id: 'dodge-challenger-hellcat', name: 'Dodge Challenger Hellcat', hp: 717, zeroToSixty: 3.6, topSpeedMph: 199, transmission: 'automatic', gears: 8, hasBodykit: true, price: 6800, color: '#7c3aed', category: 'Muscle' },
  { id: 'audi-rs3', name: 'Audi RS3', hp: 401, zeroToSixty: 3.6, topSpeedMph: 180, transmission: 'automatic', gears: 7, hasBodykit: true, price: 4600, color: '#22c55e', category: 'Sports Sedan' },
  { id: 'bmw-m2', name: 'BMW M2', hp: 453, zeroToSixty: 3.9, topSpeedMph: 177, transmission: 'manual', gears: 6, hasBodykit: true, price: 4900, color: '#38bdf8', category: 'Sports Coupe' },
  { id: 'alfa-romeo-giulia-qv', name: 'Alfa Romeo Giulia QV', hp: 505, zeroToSixty: 3.8, topSpeedMph: 191, transmission: 'automatic', gears: 8, hasBodykit: false, price: 5900, color: '#b91c1c', category: 'Sports Sedan' },
  { id: 'lexus-rcf', name: 'Lexus RC F', hp: 472, zeroToSixty: 4.2, topSpeedMph: 168, transmission: 'automatic', gears: 8, hasBodykit: true, price: 5100, color: '#f97316', category: 'Sports Coupe' },
  { id: 'chevrolet-corvette-c8', name: 'Chevrolet Corvette C8 Z51', hp: 495, zeroToSixty: 2.9, topSpeedMph: 194, transmission: 'automatic', gears: 8, hasBodykit: true, price: 6900, color: '#0ea5e9', category: 'Supercar' },
  { id: 'audi-r8-v10', name: 'Audi R8 V10 Performance', hp: 602, zeroToSixty: 3.1, topSpeedMph: 205, transmission: 'automatic', gears: 7, hasBodykit: true, price: 9600, color: '#94a3b8', category: 'Supercar' },
  { id: 'mclaren-720s', name: 'McLaren 720S', hp: 710, zeroToSixty: 2.7, topSpeedMph: 212, transmission: 'automatic', gears: 7, hasBodykit: true, price: 13500, color: '#f97316', category: 'Exotic' },
  { id: 'ferrari-488-pista', name: 'Ferrari 488 Pista', hp: 710, zeroToSixty: 2.7, topSpeedMph: 211, transmission: 'automatic', gears: 7, hasBodykit: false, price: 14500, color: '#dc2626', category: 'Exotic' },
  { id: 'porsche-911-turbo-s', name: 'Porsche 911 Turbo S', hp: 640, zeroToSixty: 2.6, topSpeedMph: 205, transmission: 'automatic', gears: 8, hasBodykit: false, price: 12000, color: '#475569', category: 'Supercar' },
  { id: 'mercedes-amg-gt-r', name: 'Mercedes-AMG GT R', hp: 577, zeroToSixty: 3.5, topSpeedMph: 198, transmission: 'automatic', gears: 7, hasBodykit: true, price: 8900, color: '#16a34a', category: 'Track' },
  { id: 'aston-martin-vantage', name: 'Aston Martin Vantage', hp: 503, zeroToSixty: 3.5, topSpeedMph: 195, transmission: 'automatic', gears: 8, hasBodykit: false, price: 8200, color: '#10b981', category: 'Sports Coupe' },
  { id: 'ford-gt', name: 'Ford GT', hp: 660, zeroToSixty: 2.8, topSpeedMph: 216, transmission: 'automatic', gears: 7, hasBodykit: false, price: 15500, color: '#2563eb', category: 'Exotic' },
  { id: 'tesla-model-s-plaid', name: 'Tesla Model S Plaid', hp: 1020, zeroToSixty: 1.99, topSpeedMph: 200, transmission: 'automatic', gears: 1, hasBodykit: false, price: 12500, color: '#f8fafc', category: 'Electric' },
  { id: 'bugatti-chiron', name: 'Bugatti Chiron', hp: 1479, zeroToSixty: 2.3, topSpeedMph: 261, transmission: 'automatic', gears: 7, hasBodykit: false, price: 24000, color: '#1e40af', category: 'Hypercar' },
  { id: 'koenigsegg-jesko', name: 'Koenigsegg Jesko', hp: 1600, zeroToSixty: 2.2, topSpeedMph: 300, transmission: 'automatic', gears: 9, hasBodykit: true, price: 28000, color: '#e2e8f0', category: 'Hypercar' }
];

const GUEST_PRESETS = {
  guest1: ['toyota-supra', 'mercedes-amg', 'bmw-m4'],
  guest2: ['civic-type-r', 'tesla-model-3', 'acura-nsx']
};

const UPGRADES = {
  turbo: { name: 'Twin-Scroll Turbo', hpBonus: 75, price: 800 },
  supercharger: { name: 'Supercharger Kit', hpBonus: 95, price: 1100 },
  nitro: { name: 'Nitrous Oxide (N2O)', hpBonus: 120, price: 950, autoOnly: true },
  bodykit: { name: 'Aero Widebody Kit', hpBonus: 15, price: 600 }
};

const RIMS = [
  { id: 'stock', name: 'Stock Alloy', price: 0 },
  { id: 'te37', name: 'Volk TE37 Bronze', price: 350 },
  { id: 'bbs', name: 'BBS LM Gold', price: 450 },
  { id: 'carbon', name: 'Forged Carbon', price: 700 }
];

const TYRES = [
  { id: 'street', name: 'Street All-Season', grip: 1.0, price: 0 },
  { id: 'sport', name: 'Sport Performance', grip: 1.08, price: 300 },
  { id: 'semislick', name: 'Semi-Slick Track', grip: 1.16, price: 600 },
  { id: 'dragslick', name: 'Drag Slicks', grip: 1.25, price: 900 }
];

module.exports = { CARS, GUEST_PRESETS, UPGRADES, RIMS, TYRES };
