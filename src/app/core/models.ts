// API DTOs — mirror the .NET records

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PagedQuery {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  search?: string;
}

// ----- Auth -----
export interface LoginRequest  { username: string; password: string; }
export interface LoginResponse { token: string; role: string; username: string; }

// ----- Airlines -----
export interface Airline {
  id: number; name: string; code: string;
  model: string; passengerCapacity: number; fuelTankCapacityLiters: number;
  country: string; isActive: boolean;
}
export interface AirlineCreate {
  name: string; code: string; model: string;
  passengerCapacity: number; fuelTankCapacityLiters: number; country: string;
}
export interface AirlineUpdate {
  name: string; model: string;
  passengerCapacity: number; fuelTankCapacityLiters: number;
  country: string; isActive: boolean;
}
export interface AirlineQuery extends PagedQuery {
  country?: string; isActive?: boolean;
}
export interface AirlineSummary {
  airlineId: number; airlineName: string; airlineCode: string;
  totalFuelPurchasedLiters: number; totalAmountSpent: number;
  totalTransactions: number; pendingInvoices: number; paidInvoices: number;
}

// ----- Country lookup (with currency) -----
export interface Country {
  id: number; name: string; code: string;
  currencyCode: string; currencySymbol: string;
  isActive: boolean;
}

// ----- Fuel Provider + Address (address carries currency via country) -----
export interface FuelProviderAddress {
  id: number; fuelProviderId: number;
  countryId: number; countryName: string;
  currencyCode: string; currencySymbol: string;
  addressLine1: string; city: string; postalCode: string;
  isHeadOffice: boolean; isActive: boolean; createdAt: string;
}
export interface FuelProviderAddressCreate {
  countryId: number; addressLine1: string; city: string; postalCode: string; isHeadOffice: boolean;
}
export interface FuelProviderAddressUpdate extends FuelProviderAddressCreate { isActive: boolean; }

export interface FuelProvider {
  id: number; name: string; code: string;
  contactInfo: string; isActive: boolean;
  currentPricePerLiter: number | null;
  createdAt: string;
  addresses: FuelProviderAddress[];
  countryIds: number[];
}
export interface FuelProviderCreate {
  name: string; code: string; contactInfo: string;
  initialPricePerLiter?: number | null;
  initialAddress?: FuelProviderAddressCreate | null;
}
export interface FuelProviderUpdate { name: string; contactInfo: string; isActive: boolean; }
export interface FuelProviderQuery extends PagedQuery { countryId?: number; isActive?: boolean; }

export interface FuelPrice {
  id: number; fuelProviderId: number; pricePerLiter: number;
  effectiveFrom: string; effectiveTo: string | null; isActive: boolean;
}
export interface FuelPriceCreate { pricePerLiter: number; effectiveFrom?: string | null; }

// ----- Fuel Transactions (now bound to a specific address → location & currency) -----
export interface FuelTransaction {
  id: number;
  airlineName: string; airlineCode: string;
  fuelProviderName: string;
  fuelProviderAddressId: number;
  locationCity: string;
  countryName: string;
  currencyCode: string;
  currencySymbol: string;
  quantityLiters: number; pricePerLiter: number; totalAmount: number;
  transactionRef: string; status: string;
  transactionDate: string; notes: string | null; hasInvoice: boolean;
}
export interface FuelTransactionCreate {
  airlineId: number;
  fuelProviderId: number;
  fuelProviderAddressId: number;       // NEW — required
  quantityLiters: number;
  notes?: string | null;
  generateInvoice?: boolean;            // default true
}
export interface FuelTransactionUpdate {
  quantityLiters: number; status: string; notes?: string | null;
}
export interface FuelTransactionQuery extends PagedQuery {
  airlineId?: number; fuelProviderId?: number; fuelProviderAddressId?: number;
  countryId?: number; status?: string;
  fromDate?: string; toDate?: string;
  hasInvoice?: boolean;
}

// ----- Invoices (currency + auto-overdue) -----
export interface Invoice {
  id: number; invoiceNumber: string;
  airlineName: string; fuelProviderName: string;
  transactionRef: string; fuelTransactionId: number;
  countryName: string;
  currencyCode: string; currencySymbol: string;
  amount: number; taxAmount: number; totalAmount: number;
  status: string;          // EFFECTIVE — auto-flips to Overdue past dueDate
  storedStatus: string;    // raw column value
  daysOverdue: number;
  invoiceDate: string; dueDate: string; paidDate: string | null;
}
export interface InvoiceCreate {
  fuelTransactionId: number;
  dueDate?: string | null;
}
export interface InvoiceQuery extends PagedQuery {
  airlineId?: number; fuelProviderId?: number; status?: string;
  fromDate?: string; toDate?: string;
}
