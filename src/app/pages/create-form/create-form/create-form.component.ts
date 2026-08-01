import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { FormsService } from '../../services/forms.service';

@Component({
    selector: 'app-create-form',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        RouterModule,
        InnerPageBannerComponent,
        NgxSpinnerModule,
    ],
    templateUrl: './create-form.component.html',
    styleUrls: ['./create-form.component.scss'],
})
export class CreateFormComponent {
    title = '';
    description = '';
    isActive = true;
    saving = false;

    constructor(
        private formsService: FormsService,
        private router: Router,
        private spinner: NgxSpinnerService,
        private toastr: ToastrService
    ) {}

    submit(form: NgForm) {
        if (form.invalid) {
            form.control.markAllAsTouched();
            return;
        }
        this.saving = true;
        this.spinner.show();
        this.formsService
            .createForm({
                title: this.title.trim(),
                description: this.description?.trim() || undefined,
                isActive: this.isActive,
            })
            .subscribe({
                next: (data) => {
                    this.spinner.hide();
                    this.saving = false;
                    this.toastr.success('تم إنشاء الاستمارة');
                    if (data?.id) {
                        this.router.navigate(['/form/dashboard', data.id]);
                    } else {
                        this.router.navigate(['/my-forms']);
                    }
                },
                error: (err) => {
                    this.spinner.hide();
                    this.saving = false;
                    this.toastr.error(err?.error?.message || 'تعذر إنشاء الاستمارة');
                },
            });
    }
}
