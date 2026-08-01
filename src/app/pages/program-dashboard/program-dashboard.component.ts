import { Component, OnInit } from '@angular/core';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { ProgramsService } from '../../services/programs.service';
import { SectionService } from '../../services/section.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
    CoachingProgramStatus,
    ProgramDetailsForUpdate,
} from '../../models/program/programs';
import { DahsboardSection } from '../../models/section/section';
import { forkJoin } from 'rxjs';
import {
    FormBuilder,
    FormGroup,
    NgModel,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { EditProgramComponent } from '../edit-program/edit-program.component';
import { ProgramSectionsComponent } from '../program-sections/program-sections.component';
import { AuthService } from '../../services/authr/auth.service';
import { CouponService, CouponDto, CreateCouponCommand } from '../../services/coupon.service';
import { ToastrService } from 'ngx-toastr';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-program-dashboard',
    imports: [
        InnerPageBannerComponent,
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        NgxSpinnerModule,
        EditProgramComponent,
        ProgramSectionsComponent,
    ],
    templateUrl: './program-dashboard.component.html',
    styleUrl: './program-dashboard.component.scss',
})
export class ProgramDashboardComponent implements OnInit {
    programId: number = 0;
    programStatus!: CoachingProgramStatus;

    // Coupons
    coupons: CouponDto[] = [];
    couponsLoading = false;
    couponSubmitting = false;
    newCoupon: CreateCouponCommand = { code: '', type: 0, discountPercentage: 100 };
    couponTypes = [
        { value: 0, label: 'مجاني 100%' },
        { value: 1, label: 'خصم بنسبة' },
    ];

    constructor(
        private route: ActivatedRoute,
        private authService: AuthService,
        private router: Router,
        private couponService: CouponService,
        private toastr: ToastrService,
        private spinner: NgxSpinnerService
    ) {
        this.route.params.subscribe((params) => {
            this.programId = +params['id'];
        });
    }

    ngOnInit(): void {
        this.checkSubscription();
        this.loadCoupons();
    }

    loadCoupons() {
        this.couponsLoading = true;
        this.couponService.getCoachCoupons().subscribe({
            next: (data) => {
                this.coupons = data.filter(c => c.coachingProgramId === this.programId);
                this.couponsLoading = false;
            },
            error: () => { this.couponsLoading = false; }
        });
    }

    createCoupon() {
        if (!this.newCoupon.code && this.newCoupon.type === 1 && !this.newCoupon.discountPercentage) {
            this.toastr.warning('نسبة الخصم مطلوبة');
            return;
        }
        this.couponSubmitting = true;
        const command: CreateCouponCommand = {
            ...this.newCoupon,
            coachingProgramId: this.programId,
            discountPercentage: this.newCoupon.type === 0 ? 100 : (this.newCoupon.discountPercentage || 10),
        };
        this.couponService.createCoachCoupon(command).subscribe({
            next: () => {
                this.toastr.success('✅ تم إنشاء الكوبون');
                this.newCoupon = { code: '', type: 0, discountPercentage: 100 };
                this.couponSubmitting = false;
                this.loadCoupons();
            },
            error: (err) => {
                this.couponSubmitting = false;
                this.toastr.error(err?.error?.message || 'فشل إنشاء الكوبون');
            }
        });
    }

    toggleCoupon(c: CouponDto) {
        this.couponService.toggleCoachCoupon(c.id).subscribe({
            next: () => {
                c.isActive = !c.isActive;
                this.toastr.success(c.isActive ? 'تم تفعيل الكوبون' : 'تم تعطيل الكوبون');
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل')
        });
    }

    deleteCoupon(c: CouponDto) {
        if (!confirm(`حذف الكوبون "${c.code}"؟`)) return;
        this.couponService.deleteCoachCoupon(c.id).subscribe({
            next: () => {
                this.coupons = this.coupons.filter(x => x.id !== c.id);
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل الحذف')
        });
    }

    private checkSubscription(): void {
        const user = this.authService.getCurrentUser();
        if (!user || user.roles?.includes('Admin')) return;
        if (!user.roles?.includes('Coach')) return;

        // Fetch fresh subscription data from API (not JWT which may be stale)
        this.authService.getUserData(user.id).subscribe({
            next: (profile) => {
                if (!profile) return;
                const isEnabled = profile.isSubscriptionEnabled;
                // null expiry = permanent subscription (no expiry date)
                const expiresAt = profile.subscriptionExpiresAt
                    ? new Date(profile.subscriptionExpiresAt)
                    : null;
                const isActive = isEnabled && (expiresAt === null || expiresAt > new Date());
                if (!isActive) {
                    this.router.navigate(['/verify-subscription']);
                }
            },
            error: () => { /* allow access on error */ }
        });
    }

    receiveData(data: CoachingProgramStatus) {
        this.programStatus = data;
    }
}
