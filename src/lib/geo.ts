import type { Food } from '@/types';

export function distanceKm(fromLat: number, fromLng: number, toLat: number, toLng: number) {
  const R = 6371;
  const dLat = toRad(toLat - fromLat);
  const dLng = toRad(toLng - fromLng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(fromLat)) * Math.cos(toRad(toLat)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(value: number) {
  return (value * Math.PI) / 180;
}

export function sortByDistance(foods: Food[], lat?: number, lng?: number) {
  if (lat === undefined || lng === undefined) return foods;
  return [...foods].sort((a, b) => distanceKm(lat, lng, a.lat, a.lng) - distanceKm(lat, lng, b.lat, b.lng));
}
