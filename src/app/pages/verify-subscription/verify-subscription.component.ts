import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { ProgramsService } from '../../services/programs.service';
import { SharedService } from '../../shared/shared.service';
import { ToastrService } from 'ngx-toastr';
import { CoachSubscriptionStatus, VerifyProofResponse } from '../../models/program/programs';
import { AuthService } from '../../services/authr/auth.service';

@Component({
    selector: 'app-verify-subscription',
    imports: [CommonModule, InnerPageBannerComponent, RouterLink],
    templateUrl: './verify-subscription.component.html',
    styleUrl: './verify-subscription.component.scss',
})
export class VerifySubscriptionComponent implements OnInit {
    selectedFile: File | null = null;
    filePreview: string | null = null;
    fileError: string | null = null;

    isSubmitting = false;
    isVerified = false;
    verificationErrors: string[] = [];
    userMemberCode: string | null = null;

    subscriptionStatus: CoachSubscriptionStatus | null = null;
    subscriptionStatusLoading = true;

    get remainingDays(): number {
        if (!this.subscriptionStatus?.trialExpiresAt) return 0;
        const expires = new Date(this.subscriptionStatus.trialExpiresAt);
        const now = new Date();
        const diff = Math.ceil((expires.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return Math.max(0, diff);
    }

    get isSubscriptionActive(): boolean {
        return this.remainingDays > 0;
    }

    constructor(
        private router: Router,
        private programService: ProgramsService,
        public sharedService: SharedService,
        private toastr: ToastrService,
        private authService: AuthService
    ) {}

    ngOnInit(): void {
        const user = this.authService.getCurrentUser();
        if (!user) {
            this.subscriptionStatusLoading = false;
            return;
        }

        this.authService.getUserData(user.id).subscribe({
            next: (profile) => {
                if (profile) {
                    this.userMemberCode = profile.title ?? null;
                    // Map coach's own subscription data into subscriptionStatus shape
                    if (profile.subscriptionExpiresAt) {
                        this.subscriptionStatus = {
                            registrationId: '',
                            trialExpiresAt: profile.subscriptionExpiresAt,
                            isPaymentVerified: profile.isSubscriptionEnabled ?? false,
                        };
                    }
                }
                this.subscriptionStatusLoading = false;
            },
            error: () => {
                this.subscriptionStatusLoading = false;
            },
        });
    }

    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (!input.files?.length) return;

        const file = input.files[0];
        this.fileError = this.sharedService.validateFile(
            file,
            ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf'],
            10000
        );

        if (this.fileError) {
            this.selectedFile = null;
            this.filePreview = null;
            return;
        }

        this.selectedFile = file;
        this.verificationErrors = [];

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                this.filePreview = e.target?.result as string;
            };
            reader.readAsDataURL(file);
        } else {
            this.filePreview = null;
        }
    }

    removeFile(): void {
        this.selectedFile = null;
        this.filePreview = null;
        this.fileError = null;
        this.verificationErrors = [];
    }

    submitProof(): void {
        if (!this.selectedFile || this.isSubmitting) return;

        this.isSubmitting = true;
        this.verificationErrors = [];

        this.programService
            .verifyCoachSubscription(this.selectedFile)
            .subscribe({
                next: (response: VerifyProofResponse) => {
                    this.isSubmitting = false;
                    if (response.success) {
                        this.isVerified = true;
                        this.toastr.success(
                            'تم التحقق من الوصل بنجاح! تم تجديد اشتراكك.',
                            'نجاح'
                        );
                    }
                },
                error: (err) => {
                    this.isSubmitting = false;
                    if (err.error?.errors) {
                        this.verificationErrors = err.error.errors;
                    } else {
                        this.toastr.error(
                            'حدث خطأ أثناء التحقق من الوصل',
                            'خطأ'
                        );
                    }
                },
            });
    }

    goToPrograms(): void {
        this.router.navigate(['/my-programs']);
    }
}
