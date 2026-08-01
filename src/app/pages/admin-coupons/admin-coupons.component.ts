import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { CouponDto, CouponService, CreateCouponCommand } from '../../services/coupon.service';

@Component({
  selector: 'app-admin-coupons',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-coupons.component.html',
  styleUrls: ['./admin-coupons.component.scss'],
})
export class AdminCouponsComponent implements OnInit {
  coupons: CouponDto[] = [];
  loading = false;

  form: CreateCouponCommand = {
    code: '',
    type: 0,
    discountPercentage: 100,
    coachingProgramId: undefined,
    expiresAt: undefined,
    maxUsages: undefined,
  };

  constructor(private couponService: CouponService, private toastr: ToastrService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.couponService.getCoupons().subscribe({
      next: (rows) => {
        this.loading = false;
        this.coupons = rows;
      },
      error: (err) => {
        this.loading = false;
        this.toastr.error(err?.error?.message || 'تعذر تحميل الكوبونات');
      },
    });
  }

  create() {
    const payload: CreateCouponCommand = {
      ...this.form,
      code: (this.form.code || '').trim(),
      discountPercentage: this.form.type === 0 ? 100 : (this.form.discountPercentage || 1),
    };

    this.couponService.createCoupon(payload).subscribe({
      next: () => {
        this.toastr.success('تم إنشاء الكوبون');
        this.form = { code: '', type: 0, discountPercentage: 100 } as any;
        this.load();
      },
      error: (err) => this.toastr.error(err?.error?.message || 'فشل الإنشاء'),
    });
  }

  toggle(c: CouponDto) {
    this.couponService.toggleCoupon(c.id).subscribe({
      next: () => { this.toastr.success('تم التحديث'); this.load(); },
      error: (err) => this.toastr.error(err?.error?.message || 'فشل العملية'),
    });
  }

  delete(c: CouponDto) {
    if (!confirm(`حذف الكوبون ${c.code}؟`)) return;
    this.couponService.deleteCoupon(c.id).subscribe({
      next: () => { this.toastr.success('تم الحذف'); this.load(); },
      error: (err) => this.toastr.error(err?.error?.message || 'فشل الحذف'),
    });
  }
}
