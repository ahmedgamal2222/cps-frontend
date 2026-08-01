import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment.development';
import { API_CONSTANTS, Result } from '../constants/apiConstants';

export interface CouponDto {
  id: number;
  code: string;
  type: string; // 'Free' | 'Percentage'
  discountPercentage: number;
  coachingProgramId?: number;
  programTitle?: string;
  expiresAt?: string;
  maxUsages?: number;
  usageCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface CreateCouponCommand {
  code: string;
  type: number; // 0=Free, 1=Percentage
  discountPercentage: number;
  coachingProgramId?: number;
  expiresAt?: string;
  maxUsages?: number;
}

export interface ValidateCouponResult {
  isValid: boolean;
  message: string;
  couponType: string;
  discountPercentage: number;
  originalPrice: number;
  finalPrice: number;
  couponId: number;
}

export interface RedeemCouponResult {
  activated: boolean;          // true => Free: تم تسجيل المستخدم مباشرة
  couponType: string;
  discountPercentage: number;
  originalPrice: number;
  finalPrice: number;
  couponId: number;
  registrationId?: string;     // موجود فقط عند activated=true
}

export interface TrainerSubscriptionDto {
  id: string;
  arName: string;
  email: string;
  title: string;
  memberCode?: string;
  isSubscriptionEnabled: boolean;
  isSubscriptionActive: boolean;
  subscriptionStartAt?: string;
  subscriptionExpiresAt?: string;
}

export interface ManageSubscriptionCommand {
  isEnabled: boolean;
  durationInMonths: number;
}

@Injectable({ providedIn: 'root' })
export class CouponService {
  private baseUrl = environment.API_URL;

  constructor(private http: HttpClient) {}

  // ─────── Admin: إدارة الكوبونات ───────

  getCoupons(): Observable<CouponDto[]> {
    return this.http
      .get<Result<CouponDto[]>>(`${this.baseUrl}${API_CONSTANTS.COUPON.GET_ALL}`)
      .pipe(map(r => r.data ?? []));
  }

  createCoupon(command: CreateCouponCommand): Observable<Result<any>> {
    return this.http.post<Result<any>>(
      `${this.baseUrl}${API_CONSTANTS.COUPON.CREATE}`,
      command
    );
  }

  deleteCoupon(id: number): Observable<Result<any>> {
    return this.http.delete<Result<any>>(
      `${this.baseUrl}${API_CONSTANTS.COUPON.DELETE}${id}`
    );
  }

  toggleCoupon(id: number): Observable<Result<any>> {
    return this.http.put<Result<any>>(
      `${this.baseUrl}${API_CONSTANTS.COUPON.TOGGLE}${id}/toggle`,
      {}
    );
  }

  // ─────── Coach: إدارة كوبونات برامجه ───────

  getCoachCoupons(): Observable<CouponDto[]> {
    return this.http
      .get<Result<CouponDto[]>>(`${this.baseUrl}${API_CONSTANTS.COUPON.COACH_GET}`)
      .pipe(map(r => r.data ?? []));
  }

  createCoachCoupon(command: CreateCouponCommand): Observable<Result<any>> {
    return this.http.post<Result<any>>(
      `${this.baseUrl}${API_CONSTANTS.COUPON.COACH_CREATE}`,
      command
    );
  }

  deleteCoachCoupon(id: number): Observable<Result<any>> {
    return this.http.delete<Result<any>>(
      `${this.baseUrl}${API_CONSTANTS.COUPON.COACH_DELETE}${id}`
    );
  }

  toggleCoachCoupon(id: number): Observable<Result<any>> {
    return this.http.put<Result<any>>(
      `${this.baseUrl}${API_CONSTANTS.COUPON.COACH_TOGGLE}${id}/toggle`,
      {}
    );
  }

  // ─────── User: التحقق من كوبون ───────

  validateCoupon(code: string, programId: number): Observable<ValidateCouponResult> {
    return this.http
      .post<Result<ValidateCouponResult>>(
        `${this.baseUrl}${API_CONSTANTS.COUPON.VALIDATE}`,
        { code, programId }
      )
      .pipe(map(r => r.data!));
  }

  /**
   * User: استرداد كوبون.
   * - Free (Activated=true)        => تم تفعيل التسجيل مباشرةً، أعد توجيهه إلى البرنامج.
   * - Percentage (Activated=false) => أكمل الدفع عبر Stripe بالسعر النهائي.
   */
  redeemCoupon(code: string, programId: number): Observable<Result<RedeemCouponResult>> {
    return this.http.post<Result<RedeemCouponResult>>(
      `${this.baseUrl}${API_CONSTANTS.COUPON.REDEEM}`,
      { code, programId }
    );
  }

  // ─────── Admin: إدارة اشتراكات المدربين ───────

  getTrainersSubscriptions(): Observable<TrainerSubscriptionDto[]> {
    return this.http
      .get<Result<TrainerSubscriptionDto[]>>(
        `${this.baseUrl}${API_CONSTANTS.TRAINER_SUBSCRIPTION.GET_ALL}`
      )
      .pipe(map(r => r.data ?? []));
  }

  manageTrainerSubscription(
    trainerId: string,
    command: ManageSubscriptionCommand
  ): Observable<Result<any>> {
    return this.http.put<Result<any>>(
      `${this.baseUrl}${API_CONSTANTS.TRAINER_SUBSCRIPTION.MANAGE}${trainerId}/subscription`,
      command
    );
  }
}
