import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import {
    FormBuilder,
    FormGroup,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms';
import {
    CoachingProgramStatus,
    ProgramDetailsForUpdate,
} from '../../models/program/programs';
import { ProgramsService } from '../../services/programs.service';
import { SharedService } from '../../shared/shared.service';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { NgIf, NgClass } from '@angular/common';

@Component({
    selector: 'app-edit-program',
    imports: [NgxSpinnerModule, ReactiveFormsModule, NgIf, NgClass],
    templateUrl: './edit-program.component.html',
    styleUrl: './edit-program.component.scss',
})
export class EditProgramComponent implements OnInit {
    programDetails: ProgramDetailsForUpdate | null = null;
    CoachingProgramStatus = CoachingProgramStatus;
    programForm!: FormGroup;
    isPaid: boolean = false;
    coverImage: File | null = null;
    certificateTemplateFile: File | null = null;
    fileErrorMessage: string | null = null;
    previewImageUrl: string | null = null;
    previewCertificateUrl: string | null = null;
    templateStatusMessage: string | null = null;

    @Input({ required: true }) programId: number = 0;
    @Output() statusEmitter: EventEmitter<CoachingProgramStatus> = new EventEmitter();

    constructor(
        private programService: ProgramsService,
        private fb: FormBuilder,
        private sharedService: SharedService,
        private spinner: NgxSpinnerService
    ) {}

    ngOnInit(): void {
        this.getDetails();
    }

    getDetails() {
        this.programService
            .getProgramDetailsForDashboard(this.programId)
            .subscribe({
                next: (response: ProgramDetailsForUpdate | undefined) => {
                    this.programDetails = response || null;
                    this.statusEmitter.emit(response?.status);
                    this.initializeForm();
                },
                error: (error) => {
                    console.log(error);
                },
            });
    }

    private handleFileChange(
        event: Event,
        allowedTypes: string[],
        maxSizeKb: number,
        onValidFile: (file: File, previewUrl: string) => void
    ) {
        const input = event.target as HTMLInputElement;
        if (!input?.files?.length) return;

        const file = input.files[0];
        const message = this.sharedService.validateFile(
            file,
            allowedTypes,
            maxSizeKb
        );

        this.fileErrorMessage = message;

        if (!message) {
            const reader = new FileReader();
            reader.onload = () => {
                onValidFile(file, reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    }

    onFileChange(event: Event) {
        this.handleFileChange(
            event,
            ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'],
            5000,
            (file, previewUrl) => {
                this.coverImage = file;
                this.previewImageUrl = previewUrl;
            }
        );
    }

    onCertificateFileChange(event: Event) {
        this.handleFileChange(
            event,
            ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'],
            5000,
            (file, previewUrl) => {
                this.certificateTemplateFile = file;
                this.previewCertificateUrl = previewUrl;
                this.templateStatusMessage = '📌 تم اختيار قالب جديد. بعد حفظ التغييرات، سيتم وضع القالب في مراجعة الأدمن.';
            }
        );
    }

    private checkTemplateStatus() {
        const status = this.programDetails?.certificateTemplateStatus;
        if (status === 'Pending') {
            this.templateStatusMessage = '⚠️ قالب الشهادة الحالي قيد المراجعة من قبل الأدمن. لن يظهر للطلاب حتى يتم اعتماده.';
        } else if (status === 'Rejected') {
            this.templateStatusMessage = '❌ تم رفض قالب الشهادة السابق. يرجى رفع قالب جديد وسنقوم بمراجعته.';
        } else if (status === 'Approved') {
            this.templateStatusMessage = '✅ قالب الشهادة معتمد ويستخدم حاليًا.';
        } else {
            this.templateStatusMessage = null;
        }
    }

    initializeForm() {
        this.isPaid = (this.programDetails?.price ?? 0) > 0;
        this.programForm = this.fb.group({
            title: [this.programDetails?.title, Validators.required],
            details: [this.programDetails?.details, Validators.required],
            aiGeneralInstructions: [this.programDetails?.aiGeneralInstructions || '', [Validators.maxLength(2000)]],
            duration: [this.programDetails?.duration, [Validators.required, Validators.min(1)]],
            status: [this.programDetails?.status, Validators.required],
            secretKey: [this.programDetails?.secretKey, Validators.required],
            price: [this.programDetails?.price ?? 0, [Validators.min(0)]],
        });
        this.checkTemplateStatus();
    }

    hasChanges(): boolean {
        const formChanged = this.programForm.dirty;
        const imageChanged = this.coverImage != null;
        const certificateChanged = this.certificateTemplateFile != null;
        return formChanged || imageChanged || certificateChanged;
    }

    onEditingProgramStatus(event: Event) {
        const newValue = (event.target as HTMLSelectElement).value;
        const status = +newValue; // convert to number

        if (status === CoachingProgramStatus.Active) {
            const confirmed = confirm(
                'احذر! لن تتمكن من إضافة المزيد من الأقسام أو المحتوى أو تعديل الترتيب بعد تفعيل البرنامج. هل أنت متأكد؟'
            );
            if (!confirmed) {
                this.programForm.patchValue({ status: CoachingProgramStatus.InActive });
            }
        } else if (status === CoachingProgramStatus.InActive) {
            const confirmed = confirm(
                'سيتم إلغاء تنشيط البرنامج وسيصبح غير مرئي للطلاب. هل أنت متأكد؟'
            );
            if (!confirmed) {
                this.programForm.patchValue({ status: CoachingProgramStatus.Active });
            }
        }
    }

    onSubmit() {
        if (this.programForm.invalid) return;

        if (this.certificateTemplateFile) {
            const confirmMsg = 'سيتم وضع قالب الشهادة الجديد قيد المراجعة، ولن يُستخدم حتى موافقة الأدمن. هل تريد المتابعة؟';
            if (!confirm(confirmMsg)) {
                return;
            }
        }

        console.log('بيانات النموذج قبل الإرسال:', this.programForm.value);
        console.log('aiGeneralInstructions قبل الإرسال:', this.programForm.value.aiGeneralInstructions);

        const formData = new FormData();
        const rawValues = this.programForm.getRawValue();

        formData.append('programId', this.programId.toString());
        formData.append('secretKey', this.programForm.value.secretKey);
        formData.append('title', this.programForm.value.title);
        formData.append('details', this.programForm.value.details);
        formData.append('duration', this.programForm.value.duration.toString());
        formData.append('status', rawValues.status.toString());
        formData.append('aiGeneralInstructions', this.programForm.value.aiGeneralInstructions || '');
        formData.append('Price', this.isPaid ? (this.programForm.value.price || 0).toString() : '0');

        if (this.coverImage) {
            formData.append('cover', this.coverImage);
        }
        if (this.certificateTemplateFile) {
            formData.append('certificateTemplate', this.certificateTemplateFile);
        }

        this.spinner.show();
        this.programService.updateProgramDetails(formData).subscribe({
            next: (response: ProgramDetailsForUpdate | undefined) => {
                this.spinner.hide();
                console.log('الاستجابة بعد التعديل:', response);
                if (response) {
                    console.log('aiGeneralInstructions بعد التعديل:', response.aiGeneralInstructions);
                    this.programDetails = response;
                    // إعادة تعيين حالة الرفع
                    this.coverImage = null;
                    this.certificateTemplateFile = null;
                    this.previewCertificateUrl = null;
                    this.programForm.markAsPristine();
                    this.checkTemplateStatus(); // تحديث حالة القالب بعد الحفظ
                }
            },
            error: (error) => {
                this.spinner.hide();
                console.error(error);
            },
        });
    }
}