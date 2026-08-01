import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';
import { API_CONSTANTS } from '../constants/apiConstants';

export interface AdminSubscriptionDto {
  id: string;
  coachingProgramId: number;
  programTitle: string;
  applicationUserId: string;
  userName: string;
  userEmail: string;
  joinDate: string;
  expiresAt?: string | null;
  isPaymentVerified: boolean;
  paymentVerifiedAt?: string | null;
  isCancelled: boolean;
  cancelledAt?: string | null;
  activationSource?: string | null;
  subscriptionCouponId?: number | null;
  adminNotes?: string | null;
  stripeSessionId?: string | null;
  stripePaymentStatus?: string | null;
  status: 'active' | 'expired' | 'cancelled';
}

export interface AdminSubscriptionListResponse {
  total: number;
  page: number;
  pageSize: number;
  items: AdminSubscriptionDto[];
}

export interface ActivateSubscriptionRequest {
  userId: string;
  programId?: number | null;
  durationDays?: number | null;
  expiresAt?: string | null;
  notes?: string;
}

export interface UpdateSubscriptionRequest {
  durationDays?: number | null;
  expiresAt?: string | null;
  clearExpiry?: boolean;
  reactivate?: boolean;
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class AdminSubscriptionService {
  private baseUrl = environment.API_URL;

  constructor(private http: HttpClient) {}

  list(filters?: {
    programId?: number;
    userId?: string;
    status?: 'active' | 'expired' | 'cancelled';
    source?: string;
    page?: number;
    pageSize?: number;
  }): Observable<AdminSubscriptionListResponse> {
    let params = new HttpParams();
    if (filters?.programId != null) params = params.set('programId', String(filters.programId));
    if (filters?.userId) params = params.set('userId', filters.userId);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.source) params = params.set('source', filters.source);
    if (filters?.page) params = params.set('page', String(filters.page));
    if (filters?.pageSize) params = params.set('pageSize', String(filters.pageSize));

    return this.http.get<AdminSubscriptionListResponse>(
      `${this.baseUrl}${API_CONSTANTS.ADMIN_SUBSCRIPTION.LIST}`,
      { params }
    );
  }

  create(body: ActivateSubscriptionRequest): Observable<any> {
    return this.http.post<any>(
      `${this.baseUrl}${API_CONSTANTS.ADMIN_SUBSCRIPTION.CREATE}`,
      body
    );
  }

  update(id: string, body: UpdateSubscriptionRequest): Observable<any> {
    return this.http.put<any>(
      `${this.baseUrl}${API_CONSTANTS.ADMIN_SUBSCRIPTION.UPDATE}${id}`,
      body
    );
  }

  // التجديد السريع
  renew(id: string, days: number): Observable<any> {
    return this.update(id, { durationDays: days, reactivate: true });
  }

  // التجديد السريع مع ملاحظة
  renewWithNotes(id: string, days: number, notes: string): Observable<any> {
    return this.update(id, { durationDays: days, reactivate: true, notes });
  }

  // جعل الاشتراك دائم
  makePermanent(id: string): Observable<any> {
    return this.update(id, { clearExpiry: true });
  }

  cancel(id: string): Observable<any> {
    return this.http.post<any>(
      `${this.baseUrl}${API_CONSTANTS.ADMIN_SUBSCRIPTION.CANCEL}${id}/cancel`,
      {}
    );
  }

  delete(id: string): Observable<any> {
    return this.http.delete<any>(
      `${this.baseUrl}${API_CONSTANTS.ADMIN_SUBSCRIPTION.DELETE}${id}`
    );
  }
}
