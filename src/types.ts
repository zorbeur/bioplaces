export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  originalPrice?: number;
  unit: string;
  producer: string;
  productionPlace: string;
  imageUrl: string;
  images?: string[];
  description: string;
  stock: number;
  rating: number;
  reviewCount?: number;
  origin?: string;
  isBio?: boolean;
  isAntiGaspi?: boolean;
  discountPercent?: number;
  wholesaleTiers?: any;
  sellerId?: string; // Optional linking to direct seller accounts
  depositPercentage?: number; // Prepayment percentage required by the seller (0-100)
}

export interface CartItem {
  product: Product;
  quantity: number;
  unitPrice?: number;
  discountPercent?: number;
  lineTotal?: number;
}

export interface LocationCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'buyer' | 'seller' | 'driver' | 'admin';
  text: string;
  timestamp: string;
  type?: 'chat' | 'instruction' | 'quick_preset' | 'status_update' | 'location';
  coordinates?: LocationCoordinates;
  encrypted?: boolean;
  iv?: string;
  status?: 'sending' | 'sent' | 'delivered' | 'read';
  readAt?: string;
  readBy?: string[];
}

export interface Order {
  id: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  referralDiscount?: number;
  referralCodeUsed?: string;
  total: number;
  totalAmount?: number;
  clientName: string;
  clientPhone: string;
  deliveryAddress: string;
  coordinates?: LocationCoordinates;
  notes?: string;
  status: 'pending' | 'preparing' | 'delivering' | 'delivered' | 'cancelled';
  createdAt: string;
  depositRequiredAmount?: number; // Total down payment required
  depositPaid?: boolean; // Has the customer paid the down payment yet?
  assignedDriverId?: string; // The ID of the driver assigned to this order
  messages?: ChatMessage[]; // Instant messaging history between buyer and seller
  buyerId?: string; // Logged-in buyer's identifier
  rating?: number; // 1-5 stars for the delivery/order
  feedback?: string; // User feedback comment
}

export interface DriverProfile {
  vehicleModel: string;
  vehicleType: 'bike' | 'cargo_bike' | 'scooter' | 'van' | 'electric_car';
  vehiclePlate?: string;
  vehiclePaperName?: string;
  vehiclePaperData?: string;
  identityDocName?: string;
  identityDocData?: string;
  idVerified: boolean;
  vehiclePaperVerified?: boolean;
  idRejectionReason?: string;
  vehiclePaperRejectionReason?: string;
  isApproved: boolean;
  driverId: string; // e.g., "DRV-A89F-3B"
}

export interface User {
  id: string;
  email: string;
  name: string;
  password?: string;
  phone?: string;
  role: 'buyer' | 'seller' | 'admin' | 'driver';
  sellerApproved?: boolean; // Requires explicit admin approval before selling
  producerName?: string; // Linked producer entity name for seller
  productionPlace?: string; // Farm location for seller
  avatarUrl?: string;
  joinedAt: string;
  createdAt?: string;
  isBanned?: boolean;
  driverProfile?: DriverProfile;
  registeredDriverIds?: string[]; // Seller's registered drivers (limit 3)
  score?: number; // Activity score (increases on delivery/purchase)
}

export interface PlatformSettings {
  marketName: string;
  freeDeliveryThreshold: number;
  baseDeliveryFee: number;
  referralRewardAmount: number;
  minOrderAmount: number;
  defaultDepositPercentage: number;
  isOrderingEnabled: boolean;
  categories?: string[];
}
