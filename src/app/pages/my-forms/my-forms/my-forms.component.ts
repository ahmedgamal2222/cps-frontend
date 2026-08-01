import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { FormsService } from '../../services/forms.service';
import { AuthService } from '../../services/authr/auth.service';
import { currentUser } from '../../constants/apiConstants';
import {
    CoachingForm,
} from '../../models/form/forms';

@Component({
    selector: 'app-my-forms',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        RouterModule,
        InnerPageBannerComponent,
        NgxSpinnerModule,
    ],
    templateUrl: './my-forms.component.html',
    styleUrls: ['./my-forms.component.scss'],
})
export class MyFormsComponent implements OnInit {
    currentUser: currentUser | null = null;
    coachForms: CoachingForm[] = [];
    clonedForms: CoachingForm[] = [];
    isLoadingCoachForms = false;
    isLoadingCloned = false;

    redeemCode: string = '';
    redeeming = false;

    activeTab: 'mine' | 'cloned' = 'mine';

    constructor(
        private formsService: FormsService,
        private authService: AuthService,
        private spinner: NgxSpinnerService,
        private toastr: ToastrService,
        private router: Router
    ) {
        this.authService.currentUser.subscribe((u) => (this.currentUser = u));
    }

    get isCoach(): boolean {
        const r = this.currentUser?.roles ?? [];
        return r.includes('Coach') || r.includes('Mentor') || r.includes('Admin');
    }

    ngOnInit(): void {
        if (this.isCoach) {
            this.loadCoachForms();
            this.activeTab = 'mine';
        } else {
            this.activeTab = 'cloned';
        }
        this.loadClonedForms();
    }

    setTab(tab: 'mine' | 'cloned') {
        this.activeTab = tab;
        if (tab === 'mine' && !this.coachForms.length && this.isCoach) this.loadCoachForms();
        if (tab === 'cloned' && !this.clonedForms.length) this.loadClonedForms();
    }

    loadCoachForms() {
        this.isLoadingCoachForms = true;
        this.formsService.getCoachForms().subscribe({
            next: (data) => {
                this.coachForms = data ?? [];
                this.isLoadingCoachForms = false;
            },
            error: () => {
                this.isLoadingCoachForms = false;
            },
        });
    }

    loadClonedForms() {
        this.isLoadingCloned = true;
        this.formsService.getMyClonedForms().subscribe({
            next: (data) => {
                this.clonedForms = data ?? [];
                this.isLoadingCloned = false;
            },
            error: () => {
                this.isLoadingCloned = false;
            },
        });
    }

    deleteForm(form: CoachingForm) {
        if (
            !confirm(
                `هل أنت متأكد من حذف الاستمارة "${form.title}"؟\nسيتم حذف كل الرسائل والاستردادات المرتبطة بها.`
            )
        )
            return;
        this.spinner.show();
        this.formsService.deleteForm(form.id).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم حذف الاستمارة');
                this.coachForms = this.coachForms.filter((f) => f.id !== form.id);
                this.clonedForms = this.clonedForms.filter((f) => f.id !== form.id);
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل الحذف');
            },
        });
    }

    copyLink(form: CoachingForm) {
        const link = this.formsService.buildShareLink(form.shareToken);
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard
                .writeText(link)
                .then(() => this.toastr.success('تم نسخ رابط المشاركة'))
                .catch(() => this.toastr.info(link));
        } else {
            this.toastr.info(link);
        }
    }

    copyCode(form: CoachingForm) {
        const value = form.formCode.toString();
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard
                .writeText(value)
                .then(() => this.toastr.success('تم نسخ الكود'))
                .catch(() => this.toastr.info(value));
        } else {
            this.toastr.info(value);
        }
    }

    submitRedeem() {
        const code = (this.redeemCode || '').trim();
        if (!/^\d{4,8}$/.test(code)) {
            this.toastr.warning('أدخل كود مكون من 4 إلى 8 أرقام');
            return;
        }
        if (!this.currentUser?.id) {
            this.toastr.warning('يجب تسجيل الدخول أولاً');
            this.router.navigate(['/login']);
            return;
        }
        this.redeeming = true;
        this.spinner.show();
        this.formsService.cloneForm({ formCode: Number(code) }).subscribe({
            next: (res) => {
                this.spinner.hide();
                this.redeeming = false;
                this.redeemCode = '';
                this.toastr.success('تم استيراد الاستمارة! يمكنك الآن إدارتها كاستمارتك الخاصة.');
                if (res?.data?.id) {
                    this.router.navigate(['/form/dashboard', res.data.id]);
                } else {
                    this.activeTab = 'cloned';
                    this.loadClonedForms();
                }
            },
            error: (err) => {
                this.spinner.hide();
                this.redeeming = false;
                this.toastr.error(err?.error?.message || 'تعذر استيراد الاستمارة');
            },
        });
    }

}
