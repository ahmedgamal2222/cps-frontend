import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { ProgramsService } from '../../services/programs.service';
import { SharedService } from '../../shared/shared.service';
import { ToastrService } from 'ngx-toastr';
import { VerifyProofResponse } from '../../models/program/programs';
import { AuthService } from '../../services/authr/auth.service';

@Component({
    selector: 'app-verify-receipt',
    imports: [CommonModule, InnerPageBannerComponent, RouterLink],
    templateUrl: './verify-receipt.component.html',
    styleUrl: './verify-receipt.component.scss',
})
export class VerifyReceiptComponent implements OnInit {
    registrationId: string = '';
    programId: number = 0;

    selectedFile: File | null = null;
    filePreview: string | null = null;
    fileError: string | null = null;

    isSubmitting = false;
    isVerified = false;
    verificationErrors: string[] = [];
    userMemberCode: string | null = null;

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private programService: ProgramsService,
        public sharedService: SharedService,
        private toastr: ToastrService,
        private authService: AuthService
    ) {}

    ngOnInit(): void {
        this.route.params.subscribe((params) => {
            this.registrationId = params['registrationId'];
            this.programId = +params['programId'];
        });

        const user = this.authService.getCurrentUser();
        if (user) {
            this.authService.getUserData(user.id).subscribe((profile) => {
                if (profile) {
                    this.userMemberCode = profile.title ?? null;
                }
            });
        }
    }

    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (!input.files?.length) return;

        const file = input.files[0];
        this.fileError = this.sharedService.validateFile(
            file,
            ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf'],
            10000 // 10MB
        );

        if (this.fileError) {
            this.selectedFile = null;
            this.filePreview = null;
            return;
        }

        this.selectedFile = file;
        this.verificationErrors = [];

        // Generate preview for images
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
            .verifyRegistrationProof(this.registrationId, this.selectedFile)
            .subscribe({
                next: (response: VerifyProofResponse) => {
                    this.isSubmitting = false;
                    if (response.success) {
                        this.isVerified = true;
                        // أبلغ الناف بار بتغيّر حالة الاشتراك ليظهر "اشتراكاتي" فورًا
                        this.programService.notifySubscriptionChanged();
                        this.toastr.success(
                            'تم التحقق من الوصل بنجاح! تم تفعيل حسابك.',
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

    goToProgram(): void {
        this.router.navigate(['/lecture-viewer', this.programId]);
    }
}
