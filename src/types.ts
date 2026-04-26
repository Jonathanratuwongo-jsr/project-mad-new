export type UserRole = 'individual' | 'organization' | 'provider' | 'admin';

export type AppUser = {
  _id: string;
  name?: string;
  email: string;
  type: UserRole;
  income?: number;
  dependents?: number;
  employmentStatus?: string;
  address?: string;
  eligibilityStatus?: 'Eligible' | 'Limited Access' | 'Not Eligible';
};

export type Food = {
  _id: string;
  name: string;
  restaurantName?: string;
  imageUrl?: string;
  lat: number;
  lng: number;
  cuisine?: 'indonesian' | 'western';
  description?: string;
  category?: string;
  allergens?: string;
  originalPrice?: number;
  discount: number;
  isFreeFood: boolean;
  isEditedByAdmin?: boolean;
  deletedAt?: number;
  sourceKey?: string;
};

export type Claim = {
  _id: string;
  userId: string;
  foodId: string;
  dayKey: string;
};

export type OrderStatus = 'pending' | 'approved' | 'completed';

export type MealOrder = {
  id: string;
  foodId: string;
  foodName: string;
  priceLabel: string;
  status: OrderStatus;
  claimCode: string;
  createdAt: number;
};

export type RestaurantDeal = Food & {
  imageUrl: string;
  restaurantName: string;
  area: string;
  cuisine: 'indonesian' | 'western';
  rating: number;
  closingTime: string;
  originalPrice: number;
  finalPrice: number;
};
