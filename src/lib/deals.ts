import type { Food, RestaurantDeal } from '@/types';

type FeaturedSeedItem = {
  sourceKey: string;
  name: string;
  restaurantName?: string;
  imageUrl?: string;
  lat: number;
  lng: number;
  cuisine: 'indonesian' | 'western';
  originalPrice: number;
  discount: number;
  isFreeFood: boolean;
};

const fallbackImages = [
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=80',
];

const restaurantNames = [
  'Sari Laut',
  'Minang Putra',
  'Dapur Bahari',
  'Warung Kobong',
  'Kios Pelangi',
  'Bakso Solo',
];

const cuisineTypes: Array<'indonesian' | 'western'> = [
  'indonesian',
  'indonesian',
  'indonesian',
  'indonesian',
  'western',
  'western',
];

const areas = ['Malalayang', 'Sario', 'Wenang', 'Tikala', 'Paal Dua', 'Mapanget'];
const closingTimes = ['21:00', '21:30', '22:00', '22:30', '23:00'];

function deterministicIndex(id: string, length: number) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash % length;
}

function normalizeBasePrice(value: number | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function foodToDeal(food: Food): RestaurantDeal {
  const nameIdx = deterministicIndex(food._id, restaurantNames.length);
  const imageIdx = deterministicIndex(`${food._id}-img`, fallbackImages.length);
  const areaIdx = deterministicIndex(`${food._id}-area`, areas.length);
  const closeIdx = deterministicIndex(`${food._id}-close`, closingTimes.length);

  const fallbackPrice = food.isFreeFood ? 18000 : 25000 + deterministicIndex(`${food._id}-price`, 25000);
  const basePrice = normalizeBasePrice(food.originalPrice, fallbackPrice);
  const finalPrice = food.isFreeFood ? 0 : Math.round(basePrice * ((100 - food.discount) / 100));

  return {
    ...food,
    imageUrl: food.imageUrl ?? fallbackImages[imageIdx],
    restaurantName: food.restaurantName ?? restaurantNames[nameIdx],
    area: areas[areaIdx],
    cuisine: food.cuisine ?? cuisineTypes[nameIdx],
    closingTime: closingTimes[closeIdx],
    rating: 4.5 + deterministicIndex(`${food._id}-rate`, 5) / 10,
    originalPrice: basePrice,
    finalPrice,
  };
}

const manadoAreas = [
  { area: 'Malalayang', lat: 1.4512, lng: 124.8045 },
  { area: 'Sario', lat: 1.4749, lng: 124.8422 },
  { area: 'Wenang', lat: 1.4854, lng: 124.8461 },
  { area: 'Tikala', lat: 1.5003, lng: 124.8712 },
  { area: 'Paal Dua', lat: 1.5111, lng: 124.8601 },
  { area: 'Mapanget', lat: 1.5452, lng: 124.9024 },
  { area: 'Tuminting', lat: 1.5108, lng: 124.8291 },
  { area: 'Bunaken Darat', lat: 1.5981, lng: 124.7563 },
  { area: 'Singkil', lat: 1.5017, lng: 124.8393 },
  { area: 'Wanea', lat: 1.4682, lng: 124.8464 },
  { area: 'Ranotana', lat: 1.4574, lng: 124.8521 },
  { area: 'Bailang', lat: 1.5628, lng: 124.8165 },
];

const indonesianMenus = [
  'Nasi Padang Set Komplit',
  'Soto Ayam Kampung',
  'Ayam Bakar Madu',
  'Rawon Daging Hitam',
  'Coto Makassar Bowl',
  'Ikan Woku Fillet',
  'Bebek Rica Pedas',
  'Nasi Campur Nusantara',
  'Sop Konro Bakar',
  'Mie Goreng Jawa',
  'Nasi Goreng Kambing',
  'Tongseng Sapi',
  'Empal Gentong Cirebon',
  'Lontong Sayur Betawi',
  'Pempek Kapal Selam',
  'Gudeg Ayam Suwir',
  'Sate Maranggi Box',
  'Bakso Urat Komplit',
  'Bubur Manado Tinutuan',
  'Gohu Tuna Bowl',
  'Nasi Liwet Solo',
  'Rendang Daging Slow Cook',
  'Ayam Penyet Sambal Ijo',
  'Soto Banjar Rempah',
  'Mie Cakalang Asap',
  'Iga Bakar Kecap',
  'Sate Taichan Nusantara',
  'Nasi Uduk Betawi',
];

const westernMenus = [
  'Smoked Beef Burger',
  'Classic Cheeseburger',
  'Creamy Carbonara',
  'Aglio Olio Chicken',
  'Fish and Chips',
  'Roast Chicken Plate',
  'Cheese Lasagna Tray',
  'BBQ Steak Bowl',
  'Mushroom Truffle Pizza',
  'Pepperoni Pan Pizza',
  'Chicken Caesar Wrap',
  'Club Sandwich Deluxe',
  'Grilled Salmon Lemon',
  'Alfredo Fettuccine',
  'Mac and Cheese Oven',
  'New York Hotdog',
  'Ribeye Steak 200g',
  'Meatball Spaghetti',
  'Chicken Cordon Bleu',
  'Buffalo Wings Basket',
  'Pesto Pasta Bowl',
  'Bacon Egg Breakfast',
  'Pulled Beef Sandwich',
  'Mediterranean Salad',
  'Baked Potato Supreme',
  'Teriyaki Chicken Rice',
  'Creamy Mushroom Soup',
  'Tuna Melt Sandwich',
];

const indonesianRestaurants = [
  'Warung Minang Raya',
  'Dapur Kampung',
  'Kedai Sulawesi',
  'Rasa Manado',
  'Pawon Rica',
  'Nusantara 88',
  'Soto Pak Haji',
  'Rumah Makan Bahari',
];

const westernRestaurants = [
  'Urban Grill House',
  'Pasta Foundry',
  'Dockside Bistro',
  'West Yard Kitchen',
  'Little Roma',
  'Grill and Smoke',
  'Brick Oven Co',
  'Cafe Northside',
];

function generateFeaturedDeals(
  cuisine: 'indonesian' | 'western',
  menus: string[],
  restaurants: string[],
) {
  return menus.map((name, index) => {
    const areaObj = manadoAreas[index % manadoAreas.length];
    const originalPrice = cuisine === 'indonesian' ? 32000 + (index % 8) * 5000 : 56000 + (index % 8) * 7000;
    const discount = [35, 40, 45, 50, 55, 60, 65, 75][index % 8];
    const isFreeFood = index % 7 === 0;
    const finalPrice = isFreeFood ? 0 : Math.round(originalPrice * ((100 - discount) / 100));

    const sourceKey = `featured-${cuisine}-${index + 1}`;

    return {
      _id: sourceKey,
      sourceKey,
      name,
      lat: areaObj.lat + ((index % 5) - 2) * 0.0011,
      lng: areaObj.lng + ((index % 5) - 2) * 0.0013,
      discount,
      isFreeFood,
      imageUrl: fallbackImages[index % fallbackImages.length],
      restaurantName: restaurants[index % restaurants.length],
      area: areaObj.area,
      cuisine,
      rating: 4.5 + (index % 5) / 10,
      closingTime: ['21:00', '21:30', '22:00', '22:30', '23:00'][index % 5],
      originalPrice,
      finalPrice,
    } satisfies RestaurantDeal;
  });
}

const FEATURED_RESTAURANT_DEALS = [
  ...generateFeaturedDeals('indonesian', indonesianMenus, indonesianRestaurants),
  ...generateFeaturedDeals('western', westernMenus, westernRestaurants),
];

const featuredDealBySourceKey = FEATURED_RESTAURANT_DEALS.reduce<Record<string, RestaurantDeal>>((acc, deal) => {
  if (deal.sourceKey) {
    acc[deal.sourceKey] = deal;
  }
  return acc;
}, {});

export function getFeaturedRestaurantDeals(): RestaurantDeal[] {
  return FEATURED_RESTAURANT_DEALS;
}

export function getFeaturedSeedPayload(): FeaturedSeedItem[] {
  return FEATURED_RESTAURANT_DEALS.map((deal) => ({
    sourceKey: deal.sourceKey ?? deal._id,
    name: deal.name,
    restaurantName: deal.restaurantName,
    imageUrl: deal.imageUrl,
    lat: deal.lat,
    lng: deal.lng,
    cuisine: deal.cuisine,
    originalPrice: deal.originalPrice,
    discount: deal.discount,
    isFreeFood: deal.isFreeFood,
  }));
}

export function resolveFeaturedDeal(food: Food): RestaurantDeal | null {
  if (!food.sourceKey) return null;
  const featured = featuredDealBySourceKey[food.sourceKey];
  if (!featured) return null;

  const originalPrice = normalizeBasePrice(food.originalPrice, featured.originalPrice);
  const discount = food.discount;
  const isFreeFood = food.isFreeFood;
  const finalPrice = isFreeFood ? 0 : Math.round(originalPrice * ((100 - discount) / 100));

  return {
    ...featured,
    _id: food._id,
    sourceKey: food.sourceKey,
    name: food.name,
    restaurantName: food.restaurantName ?? featured.restaurantName,
    imageUrl: food.imageUrl ?? featured.imageUrl,
    cuisine: food.cuisine ?? featured.cuisine,
    isFreeFood,
    discount,
    originalPrice,
    finalPrice,
    lat: food.lat,
    lng: food.lng,
  };
}

export function formatRupiah(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}
