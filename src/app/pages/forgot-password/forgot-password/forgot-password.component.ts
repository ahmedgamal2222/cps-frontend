import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, PLATFORM_ID } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { AuthService } from '../../services/authr/auth.service';

@Component({
    selector: 'app-forgot-password',
    imports: [CommonModule, ReactiveFormsModule, RouterLink],
    templateUrl: './forgot-password.component.html',
    styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
    isSubmitting = false;

    form = new FormGroup({
        email: new FormControl('', [Validators.required, Validators.email]),
    });

    constructor(
        private authService: AuthService,
        private toastr: ToastrService,
        @Inject(PLATFORM_ID) private platformId: object
    ) {}

    submit(): void {
        if (this.form.invalid || this.isSubmitting) {
            this.form.markAllAsTouched();
            return;
        }

        this.isSubmitting = true;
        const email = this.form.value.email!.trim();
        let callbackUrlBase: string | undefined;
        if (isPlatformBrowser(this.platformId)) {
            const origin = window.location.origin;
            callbackUrlBase = origin.endsWith('/') ? origin : `${origin}/`;
        }

        this.authService.sendResetPasswordEmail(email, callbackUrlBase).subscribe({
            next: (res) => {
                this.isSubmitting = false;
                this.toastr.success(res.message || 'تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني', 'نجاح');
                this.form.reset();
            },
            error: (err) => {
                this.isSubmitting = false;
                const message = err?.error?.message || 'تعذر إرسال رابط إعادة التعيين';
                this.toastr.error(message, 'خطأ');
            },
        });
    }
}
