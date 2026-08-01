import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { AuthService } from '../../services/authr/auth.service';

@Component({
    selector: 'app-reset-password',
    imports: [CommonModule, ReactiveFormsModule, RouterLink],
    templateUrl: './reset-password.component.html',
    styleUrl: './reset-password.component.scss',
})
export class ResetPasswordComponent implements OnInit {
    userId = '';
    token = '';
    isSubmitting = false;

    form = new FormGroup({
        newPassword: new FormControl('', [Validators.required, Validators.minLength(6)]),
        confirmPassword: new FormControl('', [Validators.required]),
    });

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private authService: AuthService,
        private toastr: ToastrService
    ) {}

    ngOnInit(): void {
        this.route.queryParamMap.subscribe((params) => {
            this.userId = params.get('userId') || '';
            this.token = params.get('token') || '';
        });
    }

    get hasValidResetData(): boolean {
        return !!this.userId && !!this.token;
    }

    submit(): void {
        if (!this.hasValidResetData) {
            this.toastr.error('رابط إعادة التعيين غير صالح', 'خطأ');
            return;
        }

        if (this.form.invalid || this.isSubmitting) {
            this.form.markAllAsTouched();
            return;
        }

        const newPassword = this.form.value.newPassword || '';
        const confirmPassword = this.form.value.confirmPassword || '';

        if (newPassword !== confirmPassword) {
            this.toastr.error('تأكيد كلمة المرور غير مطابق', 'خطأ');
            return;
        }

        this.isSubmitting = true;
        this.authService.resetPassword(this.userId, this.token, newPassword).subscribe({
            next: (res) => {
                this.isSubmitting = false;
                this.toastr.success(res.message || 'تم تحديث كلمة المرور بنجاح', 'نجاح');
                this.router.navigate(['/login']);
            },
            error: (err) => {
                this.isSubmitting = false;
                const message = err?.error?.message || 'تعذر تحديث كلمة المرور';
                this.toastr.error(message, 'خطأ');
            },
        });
    }
}
