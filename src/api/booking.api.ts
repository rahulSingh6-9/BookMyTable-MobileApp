import { get, patchRaw, post, postRaw } from '@/services/http/apiClient';

export interface AvailabilityTable {
  id: string;
  name: string;
  capacity: number;
  type: string;
  status: string;
  price: number;
  priceSource?: string;
  floorLabel?: string;
  sectionLabel?: string;
  availableSlots: string[];
}

export interface AvailabilityResponse {
  tables: AvailabilityTable[];
  slots: string[];
}

export interface InitiateHoldPayload {
  restaurantId: string;
  tables: Array<{
    tableId: string;
    tableName?: string;
    tableType?: string;
  }>;
  date: string;
  slot: string;
  guests: number;
  specialRequests?: string;
  paymentMethod?: string;
}

export interface InitiateHoldResult {
  bookingId: string;
  orderId: string;
  /** Amount in paise (smallest currency unit). */
  amount: number;
  /** Authoritative amount in INR for display. */
  amountDisplay: number;
  currency: string;
  keyId: string;
  holdExpiresAt: string;
}

export interface VerifyPaymentPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  bookingId: string;
}

export interface VerifyPaymentResult {
  bookingId: string;
  status: string;
  paymentStatus: string;
  alreadyConfirmed?: boolean;
}

export interface BookingRestaurantRef {
  _id: string;
  branchName?: string;
  name?: string;
  slug?: string;
  images?: string[];
  address?: {
    addressLine1?: string;
    area?: string;
    city?: string;
  };
  cuisines?: string[];
  contactPhone?: string;
}

export interface BookingTableItem {
  tableId?: string;
  tableName?: string;
  tableType?: string;
  tablePrice?: number;
  sectionLabel?: string;
  floorLabel?: string;
}

export interface BookingRecord {
  _id: string;
  restaurantId: BookingRestaurantRef | string;
  date: string;
  time: string;
  guests: number;
  status: 'payment_pending' | 'pending' | 'confirmed' | 'cancelled' | 'expired' | 'completed' | (string & {});
  paymentStatus?: 'pending' | 'paid' | 'failed' | 'refunded' | (string & {});
  paymentMethod?: string;
  specialRequests?: string;
  tableId?: string;
  tableName?: string;
  tables?: BookingTableItem[];
  tablePrice?: number;
  foodTotal?: number;
  tax?: number;
  grandTotal?: number;
  currency?: string;
  holdExpiresAt?: string;
  cancellationReason?: string;
  cancelledAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingQRResult {
  qrToken?: string;
  token?: string;
  bookingId?: string;
  status?: string;
  date?: string;
  time?: string;
  guests?: number;
  restaurantName?: string;
  [key: string]: unknown;
}

/** GET /availability/:branchSlug?date=YYYY-MM-DD&guests=N */
export async function getAvailability(params: {
  branchSlug: string;
  date: string;
  guests: number;
  tableType?: string;
}): Promise<AvailabilityResponse> {
  const query: Record<string, unknown> = {
    date: params.date,
    guests: params.guests,
  };
  if (params.tableType) {
    query.tableType = params.tableType;
  }
  const data = await get<Partial<AvailabilityResponse>>(
    `/availability/${encodeURIComponent(params.branchSlug)}`,
    { params: query },
  );
  return {
    tables: Array.isArray(data?.tables) ? data.tables : [],
    slots: Array.isArray(data?.slots) ? data.slots : [],
  };
}

/** POST /booking/hold — atomically holds selected table(s) and creates Razorpay order. */
export function initiateBookingHold(payload: InitiateHoldPayload): Promise<InitiateHoldResult> {
  return post<InitiateHoldResult>('/booking/hold', payload);
}

/** POST /booking/release-hold — releases active temporary hold on checkout dismiss. */
export async function releaseBookingHold(
  bookingId: string,
): Promise<{ success?: boolean; message?: string }> {
  return postRaw<{ success?: boolean; message?: string }>('/booking/release-hold', { bookingId });
}

/** POST /payments/verify — server-side cryptographic signature verification & confirmation. */
export function verifyBookingPayment(payload: VerifyPaymentPayload): Promise<VerifyPaymentResult> {
  return post<VerifyPaymentResult>('/payments/verify', payload);
}

/** GET /booking/my — authenticated user's booking history. */
export async function getMyBookings(): Promise<BookingRecord[]> {
  const data = await get<BookingRecord[]>('/booking/my');
  return Array.isArray(data) ? data : [];
}

/** GET /booking/:id — single booking detail (owner/staff/admin only). */
export function getBookingById(bookingId: string): Promise<BookingRecord> {
  return get<BookingRecord>(`/booking/${encodeURIComponent(bookingId)}`);
}

/** GET /booking/:id/qr — check-in QR payload for confirmed booking. */
export function getBookingQR(bookingId: string): Promise<BookingQRResult> {
  return get<BookingQRResult>(`/booking/${encodeURIComponent(bookingId)}/qr`);
}

/** PATCH /booking/:id/cancel — cancels booking subject to restaurant policy. */
export function cancelBooking(
  bookingId: string,
  reason?: string,
): Promise<{ success?: boolean; message?: string; booking?: BookingRecord }> {
  return patchRaw<{ success?: boolean; message?: string; booking?: BookingRecord }>(
    `/booking/${encodeURIComponent(bookingId)}/cancel`,
    reason ? { reason } : {},
  );
}
