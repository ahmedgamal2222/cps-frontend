import { NgFor, NgIf } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { NavbarComponent } from '../../common/navbar/navbar.component';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { FooterComponent } from '../../common/footer/footer.component';
import {
    FormGroup,
    Validators,
    FormControl,
    ReactiveFormsModule,
    ValidatorFn,
    AbstractControl,
    ValidationErrors,
} from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { Register } from '../../models/auth/auth';
import { AuthService } from '../../services/authr/auth.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Result } from '../../constants/apiConstants';
import { NgxSpinnerModule } from 'ngx-spinner';

export const confirmPasswordValidator: ValidatorFn = (
    group: AbstractControl
): ValidationErrors | null => {
    const password = group.get('password')?.value;
    const confirmPassword = group.get('confirmPassword')?.value;

    return password === confirmPassword ? null : { passwordMismatch: true };
};

@Component({
    selector: 'app-contact-page',
    imports: [
        NavbarComponent,
        InnerPageBannerComponent,
        FooterComponent,
        ReactiveFormsModule,
        FormsModule,
        NgIf,
        NgxSpinnerModule,
        RouterLink
    ],
    templateUrl: './register.component.html',
    styleUrl: './register.component.scss',
})
export class RegisterComponent implements OnInit {
    registerFailed: boolean = false;
    registeObj: Register = new Register();
    errorMessage: string = '';
    inforMessage: string = '';
    noMemberCode: boolean = false;
    returnUrl: string = '';
    registerForm = new FormGroup(
        {
            email: new FormControl('', [Validators.required, Validators.email]),
            password: new FormControl('', [Validators.required, Validators.minLength(6)]),
            confirmPassword: new FormControl('', [Validators.required]),
            arName: new FormControl('', [Validators.required]),
            memberCode: new FormControl('', [Validators.minLength(8)]),
        },
        { validators: confirmPasswordValidator }
    );

    constructor(private authService: AuthService, private router: Router, private route: ActivatedRoute) {}

    ngOnInit(): void {
        this.returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '';
    }

    onSubmit() {
        this.registeObj.email = this.registerForm.value.email!;
        this.registeObj.password = this.registerForm.value.password!;
        this.registeObj.arName = this.registerForm.value.arName!;
        this.registeObj.title = '';
        this.registeObj.memberCode = this.noMemberCode ? '' : (this.registerForm.value.memberCode?.trim() ?? '');

        this.authService.register(this.registeObj).subscribe({
            next: (res: Result<string> | undefined) => {
                if (res) {
                    this.inforMessage = 'تم التسجيل بنجاح! تم إرسال رابط التأكيد إلى بريدك الإلكتروني. يرجى تفعيل حسابك قبل تسجيل الدخول.';
                    this.errorMessage = '';
                    const loginUrl = this.returnUrl ? `/login?returnUrl=${encodeURIComponent(this.returnUrl)}` : '/login';
                    setTimeout(() => this.router.navigateByUrl(loginUrl), 3000);
                }
            },
            error: (err) => {
                this.errorMessage = err?.error?.message || 'حدث خطأ أثناء التسجيل';
            },
        });
    }
}
