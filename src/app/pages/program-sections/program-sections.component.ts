import {
    Component,
    Input,
    OnInit,
    TemplateRef,
    ViewChild,
} from '@angular/core';
import { SectionService } from '../../services/section.service';
import {
    DahsboardContent,
    DahsboardSection,
} from '../../models/section/section';
import { CommonModule, NgFor, NgIf } from '@angular/common';
import {
    FormBuilder,
    FormGroup,
    FormsModule,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms';
import {
    NgbAccordionConfig,
    NgbAccordionModule,
    NgbModal,
    NgbModule,
} from '@ng-bootstrap/ng-bootstrap';
import {
    CoachingProgramStatus,
    ContentPassingRequirement,
    ContentType,
} from '../../models/program/programs';
import { SharedService } from '../../shared/shared.service';
import { ContentService } from '../../services/content.service';
import { ProgramsService } from '../../services/programs.service';
import { RouterLink, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';

export type DashboardSectionUI = DahsboardSection & {
    editingIndex: boolean;
    contents: DashboardContentUI[];
};
type DashboardContentUI = DahsboardContent & { editingIndex: boolean };

@Component({
    selector: 'app-program-sections',
    imports: [
        NgIf,
        ReactiveFormsModule,
        NgbModule,
        NgbAccordionModule,
        CommonModule,
        RouterLink,
        FormsModule,
    ],
    templateUrl: './program-sections.component.html',
    styleUrl: './program-sections.component.scss',
    providers: [NgbAccordionConfig],
})
export class ProgramSectionsComponent implements OnInit {
    ContentType = ContentType;
    ContentPassingRequirement = ContentPassingRequirement;

    @Input({ required: true }) programId!: number;
    @Input({ required: true }) programStatus!: CoachingProgramStatus;
    @ViewChild('sectionModal') sectionModalRef!: TemplateRef<any>;
    @ViewChild('contentModal') contentModal!: TemplateRef<any>;

    sections: DashboardSectionUI[] | null = null;
    sectionForm: FormGroup;
    mentorsEmails: string[] = [];

    contentForm!: FormGroup;
    selectedSectionId!: number;
    selectedFile: File | null = null;
    imagePreviewUrl: string | null = null;
    editingIndex?: number;
    fileError: string | null = null;

    // Auto-calculated indexes for display
    nextSectionIndexDisplay: number = 0;
    nextContentIndexDisplay: number = 0;

    // Description & Audio for content creation
    contentDescription: string = '';
    contentAudioFile: File | null = null;
    contentAudioError: string | null = null;
    private mediaRecorder: MediaRecorder | null = null;
    private audioChunks: Blob[] = [];
    isRecording = false;
    recordingTime = '00:00';
    private recordingInterval: any;
    private recordingStartTime = 0;
    recordedAudioUrl: string | null = null;

    interventionCount: number = 0;
    unreadChatsCount: number = 0;

    @ViewChild('editSectionModal') editSectionModalRef!: TemplateRef<any>;
    editSectionForm!: FormGroup;
    addMentorForm!: FormGroup;
    editingSectionId: number | null = null;
    @ViewChild('addMentorModal') addMentorModalRef!: TemplateRef<any>;

    deletingSectionId: number | null = null;
    deletingContentId: number | null = null;
    movingContentId: number | null = null;

    get programIsNotActive(): boolean {
        return this.programStatus !== CoachingProgramStatus.Active;
    }

    constructor(
        private sectionService: SectionService,
        private fb: FormBuilder,
        private modalService: NgbModal,
        config: NgbAccordionConfig,
        public sharedService: SharedService,
        private contentService: ContentService,
        private programsService: ProgramsService,
        private toastr: ToastrService,
        private router: Router
    ) {
        this.sectionForm = this.fb.group({
            sectionName: ['', Validators.required],
        });

        this.editSectionForm = this.fb.group({
            sectionName: ['', Validators.required],
            sectionIndex: [null, [Validators.required, Validators.min(0)]],
        });

        this.contentForm = this.fb.group({
            title: ['', Validators.required],
            contentType: [null, Validators.required],
            contentUrl: [''],
            requiredEffort: [''],
            minutes: [null, [Validators.required, Validators.min(1)]],
            passingMark: [null, [Validators.min(0), Validators.max(100)]],
            textContent: [null],
            contentPassingRequirement: ['', Validators.required],
            manualPassingInstructions: [''],
            isAiChatEnabled: [false],
            isInstructorChatEnabled: [false],
        });

        this.addMentorForm = this.fb.group({
            email: ['', [Validators.required, Validators.email]],
        });

        config.closeOthers = true;
    }

    logFormStatus(): void {
        console.log('Form Valid:', this.contentForm.valid);

        Object.keys(this.contentForm.controls).forEach((controlName) => {
            const control = this.contentForm.get(controlName);
            console.log(
                `${controlName} => Value:`,
                control?.value,
                '| Valid:',
                control?.valid,
                '| Errors:',
                control?.errors
            );
        });

        console.log('File Error:', this.fileError);
    }

    ngOnInit(): void {
        this.getSections();
        this.getMentors();
        this.loadDashboardCounts();
        this.contentForm.valueChanges.subscribe(() => {
            this.logFormStatus();
        });

        // Toggle textContent required based on AI chat enabled
        this.contentForm.get('isAiChatEnabled')?.valueChanges.subscribe((enabled: boolean) => {
            const textContentControl = this.contentForm.get('textContent');
            const passingRequirement = this.contentForm.get('contentPassingRequirement')?.value;
            const requiresText =
                passingRequirement == ContentPassingRequirement.AiExam ||
                passingRequirement == ContentPassingRequirement.ConversationalEssay;
            if (enabled || requiresText) {
                textContentControl?.setValidators([Validators.required]);
            } else {
                textContentControl?.clearValidators();
            }
            textContentControl?.updateValueAndValidity();

            if (
                !enabled &&
                passingRequirement == ContentPassingRequirement.ConversationalEssay
            ) {
                this.contentForm
                    .get('isAiChatEnabled')
                    ?.setValue(true, { emitEvent: false });
                this.toastr.warning(
                    'لا يمكن إيقاف الدردشة مع الذكاء الاصطناعي عند اختيار الاختبار التحاوري المقالي.',
                    'تنبيه'
                );
            }
        });
    }

    loadDashboardCounts(): void {
        // عدد الطلاب الذين يحتاجون تدخل يدوي في هذا البرنامج
        this.contentService.getStudentsNeedingIntervention().subscribe({
            next: (students) => {
                this.interventionCount = students?.filter(s => s.programId === this.programId).length || 0;
            },
            error: () => { this.interventionCount = 0; }
        });

        // عدد الرسائل غير المقروءة في محادثات الطلاب داخل هذا البرنامج
        this.programsService.getStudentsNotifications(this.programId).subscribe({
            next: (students) => {
                this.unreadChatsCount = (students || []).reduce((total, student) => {
                    const studentUnread = (student.contents || []).reduce((contentTotal, content) => {
                        return contentTotal + (content.messagesCount || 0);
                    }, 0);

                    return total + studentUnread;
                }, 0);
            },
            error: () => { this.unreadChatsCount = 0; }
        });
    }

    getMentors() {
        this.contentService.getCourseMentors(this.programId).subscribe({
            next: (response: string[] | undefined) => {
                if (response) {
                    this.mentorsEmails = response;
                }
            },
            error: (error) => {
                console.error(error);
            },
        });
    }

    openMentorModal() {
        this.addMentorForm.reset();
        this.modalService.open(this.addMentorModalRef, { centered: true });
        setTimeout(() => {
            const input = document.querySelector(
                '#mentorEmailInput'
            ) as HTMLElement;
            input?.focus();
        }, 100);
    }

    submitAddMentor(modal: any): void {
        if (this.addMentorForm.valid) {
            const email = this.addMentorForm.value.email;

            if (confirm(`هل أنت متأكد من إضافة المدرب بالبريد: ${email}؟`)) {
                this.contentService.addMentor(this.programId, email).subscribe({
                    next: (response: any) => {
                        const message = response?.message || 'تم إرسال طلب إضافة المدرب للإدارة للمراجعة';
                        this.toastr.success(message);
                        modal.close();
                        this.getMentors();
                    },
                    error: (err) => {
                        this.toastr.error(err?.error?.message || 'فشل في إرسال طلب إضافة المدرب');
                        console.error(err);
                    },
                });
            }
        }
    }

    getSections() {
        this.sectionService.getSectionsForDashboard(this.programId).subscribe({
            next: (response: DahsboardSection[] | undefined) => {
                this.sections = (response ?? [])
                    .sort((a, b) => a.index - b.index)
                    .map((section) => ({
                        ...section,
                        editingIndex: false,
                        contents: (section.contents ?? [])
                            .filter((content) => content != null && content !== undefined && !!content.id)
                            .sort((a, b) => a.index - b.index)
                            .map((content) => ({
                                ...content,
                                editingIndex: false,
                            })),
                    }));
            },
            error: (error) => {
                console.error(error);
            },
        });
    }

    createContent(sectionId: number) {
        console.log(sectionId);
    }

    openSectionModal() {
        this.sectionForm.reset();
        this.nextSectionIndexDisplay = this.getNextSectionIndex();
        this.modalService.open(this.sectionModalRef, { centered: true });
    }

    isSectionIndexValid(index: number, sectionId?: number): boolean {
        return !this.sections?.find(
            (section) => section.index == index && section.id !== sectionId
        );
    }

    openEditSectionModal(section: DashboardSectionUI) {
        this.editingSectionId = section.id;
        this.editSectionForm.patchValue({
            sectionName: section.name,
            sectionIndex: section.index,
        });

        this.modalService.open(this.editSectionModalRef, { centered: true });
    }

    submitEditSection(modal: any) {
        if (this.editSectionForm.valid && this.editingSectionId !== null) {
            const formValue = this.editSectionForm.value;

            if (
                !this.isSectionIndexValid(
                    formValue.sectionIndex,
                    this.editingSectionId
                )
            ) {
                this.toastr.error('لا يجب تكرار ترتيب القسم');
                return;
            }

            this.sectionService
                .updateSection(
                    this.editingSectionId,
                    formValue.sectionName,
                    formValue.sectionIndex
                )
                .subscribe({
                    next: () => {
                        modal.close();
                        this.getSections();
                    },
                    error: (err) => console.error(err),
                });
        }
    }

    isContentIndexValid(index: number, sectionId: number): boolean {
        return !this.sections?.find(
            (section) =>
                section.contents?.find((content) => content.index === index) &&
                section.id === sectionId
        );
    }

    getSectionContents(section: DashboardSectionUI): DashboardContentUI[] {
        return (section.contents ?? []).filter((c): c is DashboardContentUI => !!c?.id);
    }

    isFirstContent(content: DashboardContentUI, section: DashboardSectionUI): boolean {
        if (!section.contents || section.contents.length === 0) return true;
        const sorted = [...section.contents].sort((a, b) => a.index - b.index);
        return sorted[0].id === content.id;
    }

    isLastContent(content: DashboardContentUI, section: DashboardSectionUI): boolean {
        if (!section.contents || section.contents.length === 0) return true;
        const sorted = [...section.contents].sort((a, b) => a.index - b.index);
        return sorted[sorted.length - 1].id === content.id;
    }

    moveContent(content: DashboardContentUI, section: DashboardSectionUI, direction: 'up' | 'down'): void {
        if (!section.contents) return;
        const sorted = [...section.contents].sort((a, b) => a.index - b.index);
        const currentPos = sorted.findIndex(c => c.id === content.id);
        const swapPos = direction === 'up' ? currentPos - 1 : currentPos + 1;
        if (swapPos < 0 || swapPos >= sorted.length) return;

        const other = sorted[swapPos];
        const tempIndex = content.index;

        // تحديث الـ UI فوراً
        content.index = other.index;
        other.index = tempIndex;
        section.contents = [...section.contents].filter(c => !!c?.id).sort((a, b) => a.index - b.index) as DashboardContentUI[];

        // حفظ في الباك‌إند باستدعاء واحد atomic
        this.movingContentId = content.id;
        this.contentService.swapContentIndex(content.id, other.id, section.id).subscribe({
            next: () => { this.movingContentId = null; },
            error: () => { this.movingContentId = null; this.getSections(); }
        });
    }

    confirmDeleteSection(section: DashboardSectionUI): void {
        const contentCount = section.contents?.length ?? 0;
        const msg = contentCount > 0
            ? `هل أنت متأكد من حذف القسم "${section.name}" وجميع محتوياته (${contentCount} محتوى)؟ لا يمكن التراجع عن هذا الإجراء.`
            : `هل أنت متأكد من حذف القسم "${section.name}"؟`;
        if (!confirm(msg)) return;

        this.deletingSectionId = section.id;
        this.sectionService.deleteSection(section.id).subscribe({
            next: () => {
                this.toastr.success('تم حذف القسم بنجاح');
                this.sections = (this.sections ?? []).filter(s => s.id !== section.id);
                this.deletingSectionId = null;
            },
            error: (err) => {
                this.toastr.error('فشل حذف القسم');
                this.deletingSectionId = null;
            }
        });
    }

    confirmDeleteContent(content: DashboardContentUI, sectionId: number): void {
        if (!confirm(`هل أنت متأكد من حذف المحتوى "${content.name}"؟ لا يمكن التراجع عن هذا الإجراء.`)) return;

        this.deletingContentId = content.id;
        this.contentService.deleteContent(content.id).subscribe({
            next: () => {
                this.toastr.success('تم حذف المحتوى بنجاح');
                const section = this.sections?.find(s => s.id === sectionId);
                if (section) {
                    section.contents = section.contents.filter(c => !!c?.id && c.id !== content.id) as DashboardContentUI[];
                }
                this.deletingContentId = null;
            },
            error: (err) => {
                this.toastr.error('فشل حذف المحتوى');
                this.deletingContentId = null;
            }
        });
    }

    private getNextSectionIndex(): number {
        if (!this.sections || this.sections.length === 0) return 0;
        return Math.max(...this.sections.map(s => s.index)) + 1;
    }

    private getNextContentIndex(sectionId: number): number {
        const section = this.sections?.find(s => s.id === sectionId);
        if (!section || !section.contents || section.contents.length === 0) return 0;
        return Math.max(...section.contents.map(c => c.index)) + 1;
    }

    onSubmit() {
        if (this.sectionForm.valid) {
            const newSection = {
                name: this.sectionForm.value.sectionName,
                index: this.getNextSectionIndex(),
                programId: this.programId,
            };

            this.sectionService.createSection(newSection).subscribe({
                next: () => {
                    this.modalService.dismissAll();
                    this.getSections();
                },
                error: (err) => console.error(err),
            });
        }
    }

    openContentModal(sectionId: number) {
        this.selectedSectionId = sectionId;
        this.contentForm.reset({
            title: '',
            contentType: null,
            contentUrl: '',
            requiredEffort: '',
            minutes: null,
            passingMark: null,
            textContent: null,
            contentPassingRequirement: '',
            manualPassingInstructions: '',
            isAiChatEnabled: false,
            isInstructorChatEnabled: false,
        });
        this.selectedFile = null;
        this.fileError = null;
        this.contentDescription = '';
        this.contentAudioFile = null;
        this.contentAudioError = null;
        this.removeRecordedAudio();
        this.nextContentIndexDisplay = this.getNextContentIndex(sectionId);
        this.modalService.open(this.contentModal);
    }

    onFileSelected(event: Event) {
        const input = event.target as HTMLInputElement;
        if (input.files?.length) {
            this.selectedFile = input.files[0];
            this.fileError = this.sharedService.validateFile(
                this.selectedFile,
                [],
                5 * 1024 // 5 MB
            );
            
            // Generate image preview if content type is Image
            if (this.contentForm.get('contentType')?.value == ContentType.Image && this.selectedFile.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    this.imagePreviewUrl = e.target?.result as string;
                };
                reader.readAsDataURL(this.selectedFile);
            } else {
                this.imagePreviewUrl = null;
            }
            
            this.contentForm.updateValueAndValidity();
        } else {
            this.selectedFile = null;
            this.imagePreviewUrl = null;
            this.fileError = null;
        }
    }

    onContentTypeChange(event: Event) {
        const selectedValue = +(event.target as HTMLSelectElement).value;

        const contentUrlControl = this.contentForm.get('contentUrl');
        const textContentControl = this.contentForm.get('textContent');
        
        // Clear ALL content-related fields first
        contentUrlControl?.clearValidators();
        contentUrlControl?.setValue(null);
        contentUrlControl?.setErrors(null);
        
        textContentControl?.clearValidators();
        textContentControl?.setValue(null);
        textContentControl?.setErrors(null);
        
        this.selectedFile = null;
        this.imagePreviewUrl = null;
        this.fileError = null;

        // Then set validators based on selected type
        if (selectedValue === ContentType.File || selectedValue === ContentType.Image) {
            // File/Image is required, URL and text are not
            // File validation will be done in onFileSelected and submitContent
        } else if (
            selectedValue === ContentType.Vimeo || 
            selectedValue === ContentType.YouTube || 
            selectedValue === ContentType.Website || 
            selectedValue === ContentType.Loom
        ) {
            // URL is required
            contentUrlControl?.setValidators([Validators.required]);
        } else if (selectedValue === ContentType.Text) {
            // Text content is required
            textContentControl?.setValidators([Validators.required]);
        }
        
        // Update validity for all controls
        contentUrlControl?.updateValueAndValidity();
        textContentControl?.updateValueAndValidity();
    }

    onPassingRequirementChange(event: Event) {
        const selectedValue = +(event.target as HTMLSelectElement).value;
        const passingMarkControl = this.contentForm.get('passingMark');
        const isAiChatEnabledControl = this.contentForm.get('isAiChatEnabled');
        const isInstructorChatEnabledControl = this.contentForm.get('isInstructorChatEnabled');
        const manualInstructionsControl = this.contentForm.get('manualPassingInstructions');
        const textContentControl = this.contentForm.get('textContent');

        // Clear validators and errors first
        passingMarkControl?.clearValidators();
        passingMarkControl?.setValue(null);
        passingMarkControl?.setErrors(null);

        // Manual instructions validators
        manualInstructionsControl?.clearValidators();
        manualInstructionsControl?.setErrors(null);

        // textContent may become required based on requirement; reset first then re-apply below
        const aiEnabled = isAiChatEnabledControl?.value === true;
        const requiresText =
            selectedValue === ContentPassingRequirement.AiExam ||
            selectedValue === ContentPassingRequirement.ConversationalEssay;
        if (requiresText || aiEnabled) {
            textContentControl?.setValidators([Validators.required]);
        } else {
            textContentControl?.clearValidators();
        }
        textContentControl?.updateValueAndValidity();

        // Then set validators based on selected requirement
        if (
            selectedValue === ContentPassingRequirement.Exam ||
            selectedValue === ContentPassingRequirement.AiExam ||
            selectedValue === ContentPassingRequirement.ConversationalEssay
        ) {
            passingMarkControl?.setValidators([
                Validators.required,
                Validators.min(0),
                Validators.max(100)
            ]);
        }

        // If Manually selected, require instructions; if Comment, optional instructions
        if (selectedValue === ContentPassingRequirement.Manually) {
            manualInstructionsControl?.setValidators([Validators.required, Validators.maxLength(1000)]);
        } else if (selectedValue === ContentPassingRequirement.Comment) {
            manualInstructionsControl?.setValidators([Validators.maxLength(1000)]);
        } else if (selectedValue === ContentPassingRequirement.ConversationalEssay) {
            manualInstructionsControl?.setValidators([Validators.maxLength(1000)]);
        } else {
            manualInstructionsControl?.setValue('');
        }

        // If Comment is selected, enable instructor chat automatically.
        // For other requirements, reset both toggles first so forced values
        // from a previously-selected requirement do not leak over.
        isAiChatEnabledControl?.setValue(false);
        isInstructorChatEnabledControl?.setValue(false);

        if (selectedValue === ContentPassingRequirement.Comment) {
            isInstructorChatEnabledControl?.setValue(true);
            isAiChatEnabledControl?.setValue(false);
        } else if (selectedValue === ContentPassingRequirement.ConversationalEssay) {
            isAiChatEnabledControl?.setValue(true);
            isInstructorChatEnabledControl?.setValue(false);
        }

        passingMarkControl?.updateValueAndValidity();
        manualInstructionsControl?.updateValueAndValidity();
    }

    // Add this new method to handle instructor chat toggle
    onInstructorChatToggle(event: Event) {
        const checkbox = event.target as HTMLInputElement;
        const currentPassingRequirement = this.contentForm.get('contentPassingRequirement')?.value;
        
        // If trying to turn OFF instructor chat while Comment is selected
        if (!checkbox.checked && currentPassingRequirement == ContentPassingRequirement.Comment) {
            // Prevent the change
            event.preventDefault();
            checkbox.checked = true;
            this.contentForm.get('isInstructorChatEnabled')?.setValue(true);
            
            // Show warning message
            this.toastr.warning(
                'لا يمكن إيقاف الدردشة مع المدرب عندما يكون متطلب الاجتياز هو التعليق. يجب السماح للمتدرب بالتعليق.',
                'تنبيه'
            );
            return;
        }

        // Conversational essay must run in AI-only chat mode
        if (
            checkbox.checked &&
            currentPassingRequirement ==
                ContentPassingRequirement.ConversationalEssay
        ) {
            event.preventDefault();
            checkbox.checked = false;
            this.contentForm.get('isInstructorChatEnabled')?.setValue(false);
            this.toastr.warning(
                'في الاختبار التحاوري المقالي تكون الدردشة مع الذكاء الاصطناعي فقط.',
                'تنبيه'
            );
        }
    }

    onContentAudioSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files?.length) {
            this.contentAudioFile = input.files[0];
            this.contentAudioError = this.sharedService.validateFile(
                this.contentAudioFile,
                ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4'],
                50000
            );
        }
    }

    private getSupportedMimeType(): string {
        const types = ['audio/webm', 'audio/mp4', 'audio/ogg'];
        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) return type;
        }
        return 'audio/webm';
    }

    async startRecording(): Promise<void> {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mediaRecorder = new MediaRecorder(stream, {
                mimeType: this.getSupportedMimeType(),
            });
            this.audioChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                const blob = new Blob(this.audioChunks, {
                    type: this.getSupportedMimeType(),
                });
                const ext = this.getSupportedMimeType().includes('webm') ? 'webm' : 'mp4';
                this.contentAudioFile = new File([blob], `recording.${ext}`, {
                    type: this.getSupportedMimeType(),
                });
                this.recordedAudioUrl = URL.createObjectURL(blob);
                stream.getTracks().forEach((track) => track.stop());
            };

            this.mediaRecorder.start();
            this.isRecording = true;
            this.recordingStartTime = Date.now();
            this.recordingInterval = setInterval(() => {
                const elapsed = Math.floor((Date.now() - this.recordingStartTime) / 1000);
                const mins = Math.floor(elapsed / 60).toString().padStart(2, '0');
                const secs = (elapsed % 60).toString().padStart(2, '0');
                this.recordingTime = `${mins}:${secs}`;
            }, 1000);
        } catch {
            this.toastr.error('لم يتم السماح بالوصول إلى الميكروفون', 'خطأ');
        }
    }

    stopRecording(): void {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            clearInterval(this.recordingInterval);
        }
    }

    removeRecordedAudio(): void {
        this.contentAudioFile = null;
        if (this.recordedAudioUrl) {
            URL.revokeObjectURL(this.recordedAudioUrl);
            this.recordedAudioUrl = null;
        }
        this.recordingTime = '00:00';
    }

    submitContent(modal: any) {
        let sectionId = this.selectedSectionId;

        const form = this.contentForm.value;
        const contentType = +form.contentType; // Convert string from <select> to number
        
        // Validate based on content type
        if (contentType === ContentType.File || contentType === ContentType.Image) {
            if (!this.selectedFile) {
                this.toastr.error('يجب اختيار ملف', 'Error');
                return;
            }
            if (this.fileError) {
                this.toastr.error(this.fileError, 'Error');
                return;
            }
        } else if (
            contentType === ContentType.Vimeo || 
            contentType === ContentType.YouTube || 
            contentType === ContentType.Website || 
            contentType === ContentType.Loom
        ) {
            if (!form.contentUrl) {
                this.toastr.error('يجب إدخال رابط المحتوى', 'Error');
                return;
            }
        } else if (contentType === ContentType.Text) {
            if (!form.textContent) {
                this.toastr.error('يجب إدخال المحتوى النصي', 'Error');
                return;
            }
        }
        
        // Validate passing mark if required
        if (
            (form.contentPassingRequirement === ContentPassingRequirement.Exam ||
            form.contentPassingRequirement === ContentPassingRequirement.AiExam ||
            form.contentPassingRequirement === ContentPassingRequirement.ConversationalEssay) &&
            (form.passingMark === null ||
                form.passingMark === undefined ||
                form.passingMark === '' ||
                +form.passingMark < 1)
        ) {
            const passingMarkControl = this.contentForm.get('passingMark');
            passingMarkControl?.markAsTouched();
            passingMarkControl?.updateValueAndValidity();
            this.toastr.warning(
                'يجب تحديد نسبة النجاح (من 1 إلى 100) عند اختيار الامتحان أو الامتحان الذكي أو الاختبار التحاوري.',
                'نسبة النجاح مطلوبة'
            );
            return;
        }

        // Check if form is valid
        if (!this.contentForm.valid) {
            this.contentForm.markAllAsTouched();
            this.toastr.error('يرجى ملء جميع الحقول المطلوبة بشكل صحيح', 'Error');
            return;
        }

        const formData = new FormData();
        
        // Append required fields with null checks
        if (sectionId !== null && sectionId !== undefined) {
            formData.append('SectionId', sectionId.toString());
        }
        
        if (form.title) {
            formData.append('Title', form.title);
        }
        
        // Backend only handles file upload for ContentType.file (2)
        // For Image type with a file, send as File type so backend processes the upload
        let backendContentType = contentType;
        if (contentType === ContentType.Image && this.selectedFile) {
            backendContentType = ContentType.File;
        }
        
        if (backendContentType !== null && backendContentType !== undefined) {
            formData.append('ContentType', backendContentType.toString());
        }
        
        if (form.requiredEffort) {
            formData.append('RequiredEffort', form.requiredEffort);
        }
        
        if (form.minutes !== null && form.minutes !== undefined) {
            formData.append('Minutes', form.minutes.toString());
        }
        
        const autoIndex = this.getNextContentIndex(sectionId);
        formData.append('Index', autoIndex.toString());
        
        if (form.contentPassingRequirement !== null && form.contentPassingRequirement !== undefined) {
            formData.append('ContentPassingRequirement', form.contentPassingRequirement.toString());
        }

        if (form.manualPassingInstructions) {
            formData.append('ManualPassingInstructions', form.manualPassingInstructions);
        }

        const isConversationalEssay =
            form.contentPassingRequirement ===
            ContentPassingRequirement.ConversationalEssay;
        const aiChatEnabled = isConversationalEssay
            ? true
            : form.isAiChatEnabled || false;
        const instructorChatEnabled = isConversationalEssay
            ? false
            : form.isInstructorChatEnabled || false;

        formData.append('IsAiChatEnabled', aiChatEnabled.toString());
        formData.append('IsInstructorChatEnabled', instructorChatEnabled.toString());

        // Append optional fields
        if (form.passingMark !== null && form.passingMark !== undefined) {
            formData.append('PassingMark', form.passingMark.toString());
        }
        
        if (form.textContent) {
            formData.append('TextContent', form.textContent);
        }
        
        if (form.contentUrl) {
            formData.append('ContentUrl', form.contentUrl);
        }
        
        if (this.selectedFile) {
            formData.append('ContentFile', this.selectedFile);
        }

        this.contentService.createContent(formData).subscribe({
            next: (response: any) => {
                const hasAsset = this.contentAudioFile != null;
                // Try to get the new content ID from the API response
                const newContentId = response?.id ?? response?.Id ?? response;
                const resolvedId = typeof newContentId === 'number' ? newContentId : null;

                if (!hasAsset) {
                    this.finishContentCreation(modal, resolvedId);
                    return;
                }

                if (resolvedId != null) {
                    this.uploadAssetForContent(resolvedId, modal);
                    return;
                }

                // Fallback: fetch sections to find the newly created content's ID
                this.sectionService.getSectionsForDashboard(this.programId).subscribe({
                    next: (sections) => {
                        const section = sections?.find(s => s.id === sectionId);
                        // Find by highest ID (most recently created) in same section
                        const newContent = section?.contents?.reduce((max, c) => c.id > (max?.id ?? 0) ? c : max, section?.contents?.[0]);
                        if (newContent?.id) {
                            this.uploadAssetForContent(newContent.id, modal);
                        } else {
                            this.toastr.warning('تم إنشاء المحتوى لكن لم يتم العثور على المعرّف لرفع المرفق', 'تنبيه');
                            this.finishContentCreation(modal, null);
                        }
                    },
                    error: () => {
                        this.finishContentCreation(modal, null);
                    },
                });
            },
            error: (err) => {
                console.error(err);
                const msg = err?.error?.Message || err?.message || 'حدث خطأ أثناء إنشاء المحتوى';
                this.toastr.error(msg, 'خطأ');
            },
        });
    }

    private uploadAssetForContent(contentId: number, modal: any): void {
        const assetFormData = new FormData();

        if (this.contentDescription.trim()) {
            assetFormData.append('description', this.contentDescription.trim());
        }
        if (this.contentAudioFile) {
            assetFormData.append('audio', this.contentAudioFile);
        }
        assetFormData.append('indx', '0');

        this.contentService.uploadContentAsset(contentId, assetFormData).subscribe({
            next: () => {
                this.finishContentCreation(modal, contentId);
            },
            error: () => {
                // Content was created but asset failed - still close and refresh
                this.toastr.warning('تم إنشاء المحتوى لكن فشل رفع المرفق', 'تنبيه');
                this.finishContentCreation(modal, contentId);
            },
        });
    }

    private finishContentCreation(modal: any, newContentId: number | null = null): void {
        const wasExamRequirement =
            this.contentForm.get('contentPassingRequirement')?.value ==
            ContentPassingRequirement.Exam;

        modal.close();
        this.getSections();
        this.contentForm.reset();
        this.selectedFile = null;
        this.fileError = null;
        this.selectedSectionId = 0;
        this.contentDescription = '';
        this.contentAudioFile = null;
        this.contentAudioError = null;
        this.removeRecordedAudio();

        // If the created content has Exam requirement, take the coach straight
        // to the questions manager so they can add questions right away.
        if (wasExamRequirement && newContentId) {
            this.toastr.success('تم إنشاء المحتوى. أضف أسئلة الامتحان الآن.', 'تم');
            this.router.navigate(['/questions/add', newContentId]);
        }
    }
}