const shops = {
  sunny: { name: 'Sunny Camera', area: 'Shinjuku', photoSpot: 'Fushimi Inari Taisha, Kyoto, Japan' },
  kitamura: { name: 'Camera no Kitamura', area: 'Shinjuku', photoSpot: 'Lake Bled, Slovenia' },
  popeye: { name: 'Popeye Camera', area: 'Meguro', photoSpot: 'Lago di Braies, Italy' },
  tokyo: { name: 'Tokyo Camera', area: 'Taito', photoSpot: 'Reynisfjara Black Sand Beach, Iceland' },
  filmHouse: { name: 'Film House', area: 'Shibuya', photoSpot: 'Brooklyn Bridge Park, New York, USA' },
  halfFrame: { name: 'Half Frame Photo', area: 'Shibuya', photoSpot: 'Gardens by the Bay, Singapore' },
  grain: { name: 'Grain Camera', area: 'Setagaya', photoSpot: 'Table Mountain, Cape Town, South Africa' },
  lightwell: { name: 'Lightwell Camera', area: 'Chiyoda', photoSpot: 'Sossusvlei, Namibia' },
  east: { name: 'East Tokyo Film', area: 'Sumida', photoSpot: 'Torres del Paine National Park, Chile' },
  silver: { name: 'Silver Room', area: 'Suginami', photoSpot: 'Göreme Open Air Museum, Türkiye' },
  aperture: { name: 'Aperture Film Shop', area: 'Koto', photoSpot: 'Ubirr, Kakadu National Park, Australia' },
  corner: { name: 'The Film Corner', area: 'Nakano', photoSpot: 'Wadi Rum Visitor Centre, Jordan' },
};

function listing(shop, count, price, minutes, change) {
  return { ...shops[shop], shopId: shop, count, price, minutes, change };
}

const products = [
  {
    id: 'portra-400-35mm', name: 'Kodak Portra 400', brand: 'Kodak', format: '35mm', speed: '400', type: 'Colour negative',
    image: 'https://store.bandccamera.com/cdn/shop/products/kodak-professional-portra-400-color-negative-film-35mm-roll-36-exp-253856.png?v=1645732607&width=500',
    about: 'A versatile colour film with fine grain and natural skin tones. The 35mm roll fits cameras that take 135 film.',
    listings: [listing('sunny', 5, 2380, 3, -2), listing('kitamura', 12, 2480, 18, 8), listing('popeye', 3, 2420, 38, 0)],
  },
  {
    id: 'gold-200-35mm', name: 'Kodak Gold 200', brand: 'Kodak', format: '35mm', speed: '200', type: 'Colour negative',
    image: 'https://store.bandccamera.com/cdn/shop/products/kodak-gold-200-color-negative-film-35mm-roll-film-36-exposures-428225.png?v=1671616513&width=500',
    about: 'A warm colour film for daylight, travel, and everyday snapshots.',
    listings: [
      listing('sunny', 12, 1680, 5, 8), listing('tokyo', 8, 1750, 20, -3), listing('filmHouse', 17, 1720, 8, 12),
      listing('halfFrame', 6, 1790, 37, 0), listing('grain', 21, 1680, 48, 16), listing('lightwell', 10, 1820, 57, -4),
      listing('silver', 4, 1750, 66, -1), listing('aperture', 15, 1690, 88, 0), listing('corner', 11, 1700, 112, 6),
    ],
  },
  {
    id: 'hp5-plus-35mm', name: 'Ilford HP5 Plus 400', brand: 'Ilford', format: '35mm', speed: '400', type: 'Black & white',
    image: 'https://store.bandccamera.com/cdn/shop/products/ilford-hp5-plus-black-and-white-negative-film-35mm-roll-36-exposures-557352.png?v=1645732604&width=500',
    about: 'A flexible black and white film for street photography, portraits, and changing light.',
    listings: [
      listing('sunny', 8, 1490, 12, 0), listing('filmHouse', 16, 1490, 23, 8), listing('tokyo', 6, 1580, 24, -2),
      listing('kitamura', 24, 1520, 31, 12), listing('popeye', 7, 1590, 35, -1), listing('halfFrame', 11, 1550, 52, 6),
      listing('grain', 13, 1510, 76, 0), listing('east', 9, 1530, 97, -2), listing('aperture', 18, 1490, 101, 12),
      listing('corner', 3, 1610, 128, -3),
    ],
  },
  {
    id: 'portra-400-120', name: 'Kodak Portra 400', brand: 'Kodak', format: '120', speed: '400', type: 'Colour negative',
    image: 'https://store.bandccamera.com/cdn/shop/products/kodak-professional-portra-400-color-negative-film-120-roll-801863.png?v=1645732610&width=500',
    about: 'Portra 400 in a 120 roll for medium format cameras. The number of frames depends on your camera.',
    listings: [listing('sunny', 3, 2590, 9, 0), listing('east', 7, 2490, 19, 5), listing('filmHouse', 0, 2680, 32, -1)],
  },
  {
    id: 'ultramax-400', name: 'Kodak UltraMax 400', brand: 'Kodak', format: '35mm', speed: '400', type: 'Colour negative',
    image: 'https://store.bandccamera.com/cdn/shop/products/kodak-gcultramax-400-color-negative-film-35mm-roll-film-36-exposures-935592.png?v=1677109885&width=500',
    about: 'An everyday colour film for handheld photos outdoors and in mixed light.',
    listings: [
      listing('kitamura', 19, 1590, 6, 12), listing('tokyo', 4, 1690, 26, -2), listing('sunny', 27, 1580, 15, 18),
      listing('popeye', 9, 1670, 34, 0), listing('filmHouse', 13, 1590, 41, 6), listing('halfFrame', 11, 1650, 47, -3),
      listing('grain', 20, 1560, 54, 10), listing('lightwell', 14, 1570, 61, 0), listing('east', 17, 1620, 75, 8),
      listing('silver', 7, 1680, 90, -1), listing('aperture', 22, 1580, 99, 12), listing('corner', 2, 1700, 136, -2),
    ],
  },
  {
    id: 'ektar-100', name: 'Kodak Ektar 100', brand: 'Kodak', format: '35mm', speed: '100', type: 'Colour negative',
    image: 'https://store.bandccamera.com/cdn/shop/products/kodak-professional-ektar-100-color-negative-film-35mm-roll-36-exp-895107.png?v=1645732601&width=500',
    about: 'A fine-grained film with saturated colours for landscapes and other subjects in bright light.',
    listings: [listing('sunny', 6, 2390, 16, -1), listing('popeye', 2, 2480, 29, -2), listing('lightwell', 11, 2380, 44, 7),
      listing('grain', 8, 2450, 62, 0), listing('corner', 5, 2400, 80, 3)],
  },
  {
    id: 'colorplus-200', name: 'Kodak ColorPlus 200', brand: 'Kodak', format: '35mm', speed: '200', type: 'Colour negative',
    image: 'https://store.bandccamera.com/cdn/shop/products/kodak-colorplus-200-color-negative-film-35mm-roll-film-36-exposures-252471.jpg?v=1691474510&width=500',
    about: 'A colour negative film for daylight photography and everyday use.',
    listings: [
      listing('tokyo', 10, 1390, 2, -4), listing('popeye', 1, 1480, 36, 0), listing('kitamura', 22, 1380, 7, 16),
      listing('filmHouse', 18, 1430, 17, 10), listing('halfFrame', 15, 1450, 40, -2), listing('grain', 26, 1370, 51, 20),
      listing('lightwell', 8, 1490, 67, -1), listing('east', 20, 1420, 72, 12), listing('silver', 14, 1400, 94, 0),
      listing('aperture', 19, 1410, 104, 9), listing('corner', 12, 1440, 148, -5),
    ],
  },
  {
    id: 'delta-3200', name: 'Ilford Delta 3200', brand: 'Ilford', format: '35mm', speed: '3200', speedLabel: 'EI 3200', type: 'Black & white',
    image: 'https://store.bandccamera.com/cdn/shop/products/ilford-delta-pro-3200-black-white-film-35mm36-exposures-929549.png?v=1645732572&width=500',
    about: 'A high-speed black and white film for low light, indoor events, and night photography.',
    listings: [listing('filmHouse', 4, 1890, 8, 3), listing('kitamura', 0, 1980, 42, -2)],
  },
  {
    id: 'acros-ii-120', name: 'Fujifilm Neopan Acros II', brand: 'Fujifilm', format: '120', speed: '100', type: 'Black & white',
    image: 'https://store.bandccamera.com/cdn/shop/products/fujifilm-neopan-acros-100ii-120-550768.png?v=1645732463&width=500',
    about: 'A fine-grained black and white film for medium format, suited to detailed scenes and long exposures.',
    listings: [listing('tokyo', 3, 2290, 11, -2), listing('filmHouse', 5, 2380, 30, 4),
      listing('lightwell', 9, 2260, 55, 0), listing('silver', 2, 2390, 91, -1)],
  },
  {
    id: 'xp2-super-120', name: 'Ilford XP2 Super 400', brand: 'Ilford', format: '120', speed: '400', type: 'Black & white',
    image: 'https://store.bandccamera.com/cdn/shop/files/ilford-xp2-super-black-and-white-negative-film-120-roll-film-847336.jpg?v=1729213654&width=500',
    about: 'A black and white medium format film that can be developed at labs that offer standard C-41 colour processing.',
    listings: [listing('popeye', 6, 1690, 4, 5), listing('filmHouse', 2, 1780, 40, -1), listing('halfFrame', 12, 1660, 22, 10),
      listing('sunny', 9, 1680, 63, -2), listing('aperture', 7, 1700, 73, 0), listing('east', 5, 1740, 105, -1)],
  },
  {
    id: 'tri-x-400', name: 'Kodak Tri-X 400', brand: 'Kodak', format: '35mm', speed: '400', type: 'Black & white',
    image: 'https://store.bandccamera.com/cdn/shop/products/2d42bde6cb6f5bcbda36f638399b76c7.png?v=1702158978&width=500',
    about: 'A classic black and white film with visible grain, often used for documentary and street photography.',
    listings: [listing('kitamura', 8, 1690, 13, 0), listing('sunny', 3, 1780, 33, -4), listing('tokyo', 19, 1630, 18, 15),
      listing('popeye', 10, 1740, 49, -2), listing('grain', 17, 1640, 58, 10), listing('lightwell', 5, 1720, 85, 0),
      listing('silver', 14, 1700, 110, 6), listing('corner', 7, 1730, 131, -1)],
  },
  {
    id: 'portra-160-120', name: 'Kodak Portra 160', brand: 'Kodak', format: '120', speed: '160', type: 'Colour negative',
    image: 'https://store.bandccamera.com/cdn/shop/products/kodak-professional-portra-160-color-negative-film-120-film-192464.png?v=1645732597&width=500',
    about: 'A fine-grained colour film for medium format portraits in daylight or controlled lighting.',
    listings: [listing('popeye', 2, 2390, 10, -1), listing('tokyo', 6, 2490, 31, 3), listing('halfFrame', 8, 2400, 28, 0),
      listing('grain', 13, 2350, 46, 8), listing('east', 4, 2430, 56, -2), listing('aperture', 9, 2400, 84, 4),
      listing('corner', 11, 2370, 118, 7)],
  },
];
