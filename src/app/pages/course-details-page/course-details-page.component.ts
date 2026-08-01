import { CommonModule, NgClass, NgIf } from '@angular/common';
import { Component, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Route, Router, RouterLink, RouterModule } from '@angular/router';
import { NavbarComponent } from '../../common/navbar/navbar.component';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { FooterComponent } from '../../common/footer/footer.component';
import { ProgramDetails } from '../../models/program/programs';
import { ProgramsService } from '../../services/programs.service';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { SectionsWithProgramsComponent } from '../../common/sections-with-programs/sections-with-programs.component';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { AuthService } from '../../services/authr/auth.service';
import { currentUser } from '../../constants/apiConstants';
import { SharedService } from '../../shared/shared.service';
import { ToastrService } from 'ngx-toastr';
import { CouponService } from '../../services/coupon.service';

@Component({
    selector: 'app-course-details-page',
    standalone: true,
    imports: [
        NgIf,
        NgClass,
        CommonModule,
        FormsModule,
        InnerPageBannerComponent,
        SectionsWithProgramsComponent,
        NgxSpinnerModule,
    ],
    templateUrl: './course-details-page.component.html',
    styleUrl: './course-details-page.component.scss',
    encapsulation: ViewEncapsulation.None,
})
export class CourseDetailsPageComponent {
    safeCoverUrl: SafeResourceUrl | null = null;

    programId: number = 0;
    programDetails: ProgramDetails | null = null;
    sectionsOpened: boolean = false;
    isLoggedIn: boolean = false;
    currentUser!: currentUser;
    isCoach: boolean = false;
    isMentor: boolean = false;
    isAdmin: boolean = false;

    couponCode = '';
    couponPreview: { discountPercentage: number; finalPrice: number; couponType: string } | null = null;
    couponError = false;
    constructor(
        private activatedRoute: ActivatedRoute,
        private programService: ProgramsService,
        private sanitizer: DomSanitizer,
        private spinner: NgxSpinnerService,
        public authService: AuthService,
        private router : Router,
        private toastr: ToastrService,
        private couponService: CouponService
    ) {
        // get id  then
        this.activatedRoute.params.subscribe((params) => {
            this.programId = +params['id'];
        });
        this.getProgramDetails();

        this.authService.isLoggedIn.subscribe((isLoggedIn) => {
            this.isLoggedIn = isLoggedIn;
        });

        ;
        this.authService.currentUser.subscribe((user) => {
            this.currentUser = user!;
                ;

            if (this.currentUser) {
                this.isCoach = this.currentUser.roles.includes('Coach');
                this.isMentor = this.currentUser.roles.includes('Mentor');
                this.isAdmin = this.currentUser.roles.includes('Admin');
            }
        });
    }
    getProgramDetails() {
        this.programService.getProgramDetails(this.programId).subscribe({
            next: (response: ProgramDetails | undefined) => {
                this.programDetails = response || null;
                if (this.programDetails?.isRegistered && this.isLoggedIn) {
                    this.router.navigate(['/lecture-viewer', this.programId]);
                    return;
                }
                if (this.programDetails?.cover) {
                    this.safeCoverUrl =
                        this.sanitizer.bypassSecurityTrustResourceUrl(
                            this.programDetails.cover
                        );
                }
            },
            error: (error) => {
                console.log(error);
            },
        });
    }
    // Video Popup
    isOpen = false;
    openPopup(): void {
        this.isOpen = true;
    }
    closePopup(): void {
        this.isOpen = false;
    }

    // Tabs
    currentTab = 'tab1';
    switchTab(event: MouseEvent, tab: string) {
        event.preventDefault();
        this.currentTab = tab;
        if (tab === 'tab2') {
            this.sectionsOpened = true;
        }
    }
    get canRegister(): boolean {
        if (!this.isLoggedIn || !this.programDetails || this.programDetails.isRegistered) return false;
        if (this.isAdmin) return true;
        if (this.isCoach) return this.programDetails.coachId !== this.currentUser?.id;
        return true;
    }

    goToLogin(): void {
        const returnUrl = `/program-details/${this.programId}`;
        this.router.navigate(['/login'], { queryParams: { returnUrl } });
    }

    goToRegister(): void {
        const returnUrl = `/program-details/${this.programId}`;
        this.router.navigate(['/register'], { queryParams: { returnUrl } });
    }

    registerProgram() {
        if (!this.programDetails) return;

        // Paid program: redirect to Stripe checkout
        if (this.programDetails.price > 0) {
            const displayPrice = this.couponPreview && this.couponPreview.finalPrice <= 0
                ? 0
                : this.couponPreview
                    ? this.couponPreview.finalPrice
                    : this.programDetails.price;

            const priceText = displayPrice === 0
                ? 'مجاني (100% خصم)'
                : this.couponPreview
                    ? `$${displayPrice} (بعد خصم ${this.couponPreview.discountPercentage}%، بدلاً من $${this.programDetails.price})`
                    : `$${this.programDetails.price}`;

            if (!confirm(`هل أنت متأكد من الاشتراك في هذا البرنامج؟\nالسعر: ${priceText}`)) return;

            const code = this.couponCode.trim();

            // If coupon is provided, redeem first:
            // - Free code => activate instantly without Stripe.
            // - Percentage => continue to Stripe with couponCode.
            if (code) {
                this.spinner.show();
                this.couponService.redeemCoupon(code, this.programId).subscribe({
                    next: (res) => {
                        const data = res?.data;

                        // Activated instantly (free code / 100%)
                        if (data?.activated) {
                            this.spinner.hide();
                            this.programDetails!.isRegistered = true;
                            this.toastr.success('تم تفعيل اشتراكك فورًا بالكود المجاني ✅');
                            this.router.navigate(['/lecture-viewer', this.programId]);
                            return;
                        }

                        // Discount code: continue to Stripe using same coupon code
                        this.programService.createStripeCheckout(this.programId, code).subscribe({
                            next: (checkout) => {
                                this.spinner.hide();
                                window.location.href = checkout.checkoutUrl;
                            },
                            error: (error) => {
                                this.spinner.hide();
                                const msg: string = error?.error?.message || 'حدث خطأ أثناء إنشاء جلسة الدفع';
                                this.toastr.error(msg, 'خطأ');
                            },
                        });
                    },
                    error: (error) => {
                        this.spinner.hide();
                        const msg: string = error?.error?.message || 'كود الخصم غير صالح';
                        this.toastr.error(msg, 'خطأ');
                    },
                });
                return;
            }

            this.spinner.show();
            this.programService.createStripeCheckout(this.programId).subscribe({
                next: (res) => {
                    this.spinner.hide();
                    window.location.href = res.checkoutUrl;
                },
                error: (error) => {
                    this.spinner.hide();
                    const msg: string = error?.error?.message || 'حدث خطأ أثناء إنشاء جلسة الدفع';
                    this.toastr.error(msg, 'خطأ');
                },
            });
            return;
        }

        // Free program: register directly
        if (confirm('هل انت متأكد من التسجيل فى البرنامج؟\nالاشتراك مجاني لمدة شهر واحد.')) {
            this.programService.registerInProgram(this.programId).subscribe({
                next: (response: number | undefined) => {
                    this.programDetails!.isRegistered = true;
                    this.toastr.success(
                        'تم التسجيل بنجاح! لديك فترة تجريبية مجانية لمدة شهر.',
                        'مبارك 🎉'
                    );
                    if(response){
                        this.router.navigate(['/lecture-viewer',this.programId]);
                    }
                },
                error: (error) => {
                    const msg: string = error?.error?.message || '';
                    if (msg.toLowerCase().includes('confirm') || msg.includes('تأكيد') || msg.includes('تفعيل')) {
                        this.toastr.warning('وصلت رسالة تأكيد الحساب، الرجاء تأكيده', 'تأكيد البريد الإلكتروني');
                    } else {
                        this.toastr.error(msg || 'حدث خطأ أثناء التسجيل', 'خطأ');
                    }
                    console.log(error);
                },
            });
        }
    }

    previewCoupon() {
        if (!this.programDetails || !this.couponCode.trim()) {
            this.couponPreview = null;
            return;
        }

        this.couponService.validateCoupon(this.couponCode.trim(), this.programId).subscribe({
            next: (v) => {
                this.couponError = false;
                this.couponPreview = {
                    discountPercentage: v.discountPercentage,
                    finalPrice: v.finalPrice,
                    couponType: v.couponType,
                };
                if (v.finalPrice <= 0 || v.couponType === 'Free') {
                    this.toastr.info('هذا كود مجاني 100% وسيتم التفعيل مباشرة بدون دفع.');
                } else {
                    this.toastr.success(`تم تطبيق خصم ${v.discountPercentage}%`);
                }
            },
            error: (err) => {
                this.couponPreview = null;
                this.couponError = true;
                const msg = err?.error?.message || 'الكود غير صالح';
                this.toastr.warning(msg);
            },
        });
    }
}
