import {
    Component,
    ElementRef,
    HostListener,
    Input,
    OnInit,
    TemplateRef,
    ViewChild,
} from '@angular/core';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import {
    CoachingProgramStatus,
    ContentPassingRequirement,
    ContentType,
} from '../../models/program/programs';
import {
    FormBuilder,
    FormGroup,
    FormsModule,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms';
import { ContentData } from '../../models/content/content';
import { ContentAsset, ContentAssetType } from '../../models/content/content';
import { SharedService } from '../../shared/shared.service';
import { ContentService } from '../../services/content.service';
import { JsonPipe, NgIf, NgFor, NgClass, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { cwd } from 'process';
import { ToastrService } from 'ngx-toastr';
import { SectionService } from '../../services/section.service';
import { DahsboardSection } from '../../models/section/section';

@Component({
    selector: 'app-content-dashboard',
    imports: [
        InnerPageBannerComponent,
        NgIf,
        NgFor,
        NgClass,
        ReactiveFormsModule,
        FormsModule,
        RouterLink,
    ],
    templateUrl: './content-dashboard.component.html',
    styleUrl: './content-dashboard.component.scss',
})
export class ContentDashboardComponent implements OnInit {
    contentId!: number;
    programId!: number;
    @ViewChild('editContentModal') editContentModal!: TemplateRef<any>;

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: MouseEvent): void {
        if (this.isSectionDropdownOpen && !this.el.nativeElement.querySelector('.section-dropdown')?.contains(event.target)) {
            this.isSectionDropdownOpen = false;
        }
        if (this.isContentTypeDropdownOpen && !this.el.nativeElement.querySelector('.content-type-dropdown')?.contains(event.target)) {
            this.isContentTypeDropdownOpen = false;
        }
        if (this.isPassingReqDropdownOpen && !this.el.nativeElement.querySelector('.passing-req-dropdown')?.contains(event.target)) {
            this.isPassingReqDropdownOpen = false;
        }
    }

    ContentType = ContentType;
    CoachingProgramStatus = CoachingProgramStatus;
    ContentPassingRequirement = ContentPassingRequirement;
    oldContentUrl!: string;
    contentForm!: FormGroup;
    selectedFile: File | null = null;
    fileError: string | null = null;
    isLoading = false;
    contentData: ContentData | null = null;
    isSubmitting = false;

    // Sections for move content feature
    sections: DahsboardSection[] = [];
    selectedSectionId: number | null = null;
    originalSectionId: number | null = null;
    isMoving = false;
    isSectionDropdownOpen = false;
    isContentTypeDropdownOpen = false;
    isPassingReqDropdownOpen = false;

    // Assets
    ContentAssetType = ContentAssetType;
    assets: ContentAsset[] = [];
    assetFile: File | null = null;
    assetAudioFile: File | null = null;
    assetDescription: string = '';
    assetFileError: string | null = null;
    assetAudioError: string | null = null;
    isUploadingAsset = false;
    isLoadingAssets = false;

    // Audio recording
    private mediaRecorder: MediaRecorder | null = null;
    private audioChunks: Blob[] = [];
    isRecording = false;
    recordingTime = '00:00';
    private recordingInterval: any;
    private recordingStartTime = 0;
    recordedAudioUrl: string | null = null;

    // Main description/audio (first asset)
    mainAssetId: number | null = null;
    mainDescription: string = '';
    originalMainDescription: string = '';
    mainAudioUrl: string | null = null;
    mainAudioFile: File | null = null;
    mainAudioError: string | null = null;
    mainAudioDeleted = false;
    isSavingMain = false;
    mainRecordedAudioUrl: string | null = null;
    isMainRecording = false;
    mainRecordingTime = '00:00';
    private mainMediaRecorder: MediaRecorder | null = null;
    private mainAudioChunks: Blob[] = [];
    private mainRecordingInterval: any;
    private mainRecordingStartTime = 0;

    constructor(
        private fb: FormBuilder,
        public sharedService: SharedService,
        private contentService: ContentService,
        private sectionService: SectionService,
        private route: ActivatedRoute,
        private toastr: ToastrService,
        private location: Location,
        private el: ElementRef
    ) {
        // get id from route
        this.contentId = this.route.snapshot.params['id'];
        this.programId = +this.route.snapshot.queryParams['programId'];
        const qSectionId = +this.route.snapshot.queryParams['sectionId'];
        if (qSectionId) this.selectedSectionId = qSectionId;
    }

    ngOnInit(): void {
        this.getContentData();
        this.loadAssets();
    }

    private initializeForm(): void {
        this.contentForm = this.fb.group({
            title: [this.contentData?.title, Validators.required],
            contentType: [this.contentData?.contentType, Validators.required],
            contentUrl: [this.contentData?.contentUrl],
            requiredEffort: [this.contentData?.requiredEffort],
            minutes: [
                this.contentData?.minutes,
                [Validators.required, Validators.min(1)],
            ],
            passingMark: [this.contentData?.passMark],
            index: [
                this.contentData?.index,
                [Validators.required, Validators.min(0)],
            ],
            textContent: [this.contentData?.contentText],
            contentPassingRequirement: [
                this.contentData?.contentPassingRequirement,
                Validators.required,
            ],
            manualPassingInstructions: [this.contentData?.manualPassingInstructions || ''],
            isAiChatEnabled: [this.contentData?.isAiChatEnabled],
            isInstructorChatEnabled: [
                this.contentData?.isInstructorChatEnabled,
            ],
            sectionId: [this.selectedSectionId || this.contentData?.sectionId],
        });

        if (this.contentData?.contentPassingRequirement) {
            this.togglePassingMarkValidators(
                this.contentData.contentPassingRequirement
            );
        }
        this.contentForm
            .get('contentPassingRequirement')
            ?.valueChanges.subscribe((value) => {
                this.togglePassingMarkValidators(value);
            });

        this.contentForm
            .get('isAiChatEnabled')
            ?.valueChanges.subscribe((enabled: boolean) => {
                const currentRequirement = this.contentForm.get(
                    'contentPassingRequirement'
                )?.value;

                if (
                    !enabled &&
                    currentRequirement ==
                        ContentPassingRequirement.ConversationalEssay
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

        this.setupConditionalValidators();
    }
    private togglePassingMarkValidators(value: ContentPassingRequirement) {
        const passingMarkControl = this.contentForm.get('passingMark');
        const isAiChatEnabledControl = this.contentForm.get('isAiChatEnabled');
        const manualInstructionsControl = this.contentForm.get('manualPassingInstructions');
        const textContentControl = this.contentForm.get('textContent');

        if (
            value === ContentPassingRequirement.Exam ||
            value == ContentPassingRequirement.AiExam ||
            value == ContentPassingRequirement.ConversationalEssay
        ) {
            passingMarkControl?.setValidators([
                Validators.required,
                Validators.min(1),
                Validators.max(100),
            ]);
        } else {
            passingMarkControl?.clearValidators();
            passingMarkControl?.setValue(null); // reset if hidden
        }

        // TextContent required when requirement depends on lecture text
        const aiEnabled = isAiChatEnabledControl?.value === true;
        const requiresText =
            value === ContentPassingRequirement.AiExam ||
            value === ContentPassingRequirement.ConversationalEssay;
        if (requiresText || aiEnabled) {
            textContentControl?.setValidators([Validators.required]);
        } else {
            textContentControl?.clearValidators();
        }
        textContentControl?.updateValueAndValidity();

        // Manual instructions validators
        if (value === ContentPassingRequirement.Manually) {
            manualInstructionsControl?.setValidators([Validators.required, Validators.maxLength(1000)]);
        } else if (value === ContentPassingRequirement.Comment) {
            manualInstructionsControl?.clearValidators();
            manualInstructionsControl?.setValidators([Validators.maxLength(1000)]);
            isAiChatEnabledControl?.setValue(false, { emitEvent: false });
        } else if (value === ContentPassingRequirement.ConversationalEssay) {
            manualInstructionsControl?.clearValidators();
            manualInstructionsControl?.setValidators([Validators.maxLength(1000)]);
            isAiChatEnabledControl?.setValue(true, { emitEvent: false });
        } else {
            manualInstructionsControl?.clearValidators();
            manualInstructionsControl?.setValue('');
        }

        passingMarkControl?.updateValueAndValidity();
        manualInstructionsControl?.updateValueAndValidity();
    }

    isTypeOfExam() {
        return (
            this.contentForm.get('contentPassingRequirement')?.value ==
                ContentPassingRequirement.Exam ||
            this.contentForm.get('contentPassingRequirement')?.value ==
                ContentPassingRequirement.AiExam ||
            this.contentForm.get('contentPassingRequirement')?.value ==
                ContentPassingRequirement.ConversationalEssay
        );
    }
    getContentData(): void {
        this.isLoading = true;
        this.contentService.getContentForEdit(this.contentId).subscribe({
            next: (response: ContentData | undefined) => {
                console.log('getContentForEdit response:', response);
                if (response) {
                    this.contentData = response;

                    this.oldContentUrl = this.contentData.contentUrl!;
                    // Only use API sectionId if we don't already have one from queryParams
                    if (!this.selectedSectionId && this.contentData.sectionId) {
                        this.selectedSectionId = this.contentData.sectionId;
                    }
                    this.originalSectionId = this.selectedSectionId;
                    this.initializeForm();
                    this.loadSections();
                }
                this.isLoading = false;
            },
            error: (error) => {
                console.error('Error fetching content data:', error);
                this.isLoading = false;
            },
        });
    }

    private loadSections(): void {
        const pid = this.programId || this.contentData?.programId;
        if (!pid) return;
        this.sectionService.getSectionsForDashboard(pid).subscribe({
            next: (sections) => {
                this.sections = sections || [];
                // If we don't have a sectionId yet, find it from sections list
                if (!this.selectedSectionId && this.contentData) {
                    for (const section of this.sections) {
                        if (section.contents?.some(c => c.id === +this.contentData!.id)) {
                            this.selectedSectionId = section.id;
                            this.originalSectionId = section.id;
                            break;
                        }
                    }
                }
                // Ensure the form sectionId matches after sections load
                if (this.selectedSectionId && this.contentForm) {
                    this.contentForm.patchValue({ sectionId: this.selectedSectionId });
                }
            },
            error: (err) => {
                console.error('Error loading sections:', err);
            },
        });
    }

    getSelectedSection(): DahsboardSection | undefined {
        return this.sections.find(s => s.id === this.contentForm?.get('sectionId')?.value);
    }

    selectSection(sectionId: number): void {
        this.contentForm.patchValue({ sectionId });
        this.isSectionDropdownOpen = false;
    }

    private populateForm(): void {
        if (!this.contentData) return;

        this.contentForm.patchValue({
            title: this.contentData.title,
            contentType: this.contentData.contentType,
            contentUrl: this.contentData.contentUrl || '',
            requiredEffort: this.contentData.requiredEffort,
            minutes: this.contentData.minutes,
            passingMark: this.contentData.passMark,
            index: this.contentData.index,
            textContent: this.contentData.contentText || '',
            contentPassingRequirement:
                this.contentData.contentPassingRequirement,
            manualPassingInstructions: this.contentData.manualPassingInstructions || '',
            isAiChatEnabled: this.contentData.isAiChatEnabled || false,
            isInstructorChatEnabled:
                this.contentData.isInstructorChatEnabled || false,
        });

        // Set up conditional validators based on current values
        this.setupConditionalValidators();
    }

    private setupConditionalValidators(): void {
        if (!this.contentData) return;

        const isInstructorChatEnabledControl = this.contentForm.get(
            'isInstructorChatEnabled'
        );

        if (
            this.contentData.contentPassingRequirement ==
            ContentPassingRequirement.Comment
        ) {
            isInstructorChatEnabledControl?.setValue(true);
        }
        // Set up content URL validation based on content type
        const contentUrlControl = this.contentForm.get('contentUrl');
        if (this.contentData.contentType === ContentType.File || this.contentData.contentType === ContentType.Image) {
            contentUrlControl?.clearValidators();
        } else {
            contentUrlControl?.setValidators([Validators.required]);
        }
        contentUrlControl?.updateValueAndValidity();

        // Set up passing mark validation based on passing requirement
        const passingMarkControl = this.contentForm.get('passingMark');
        if (this.isTypeOfExam()) {
            passingMarkControl?.setValidators([
                Validators.required,
                Validators.min(1),
                Validators.max(100), // should be max, not min(100)
            ]);
        } else {
            passingMarkControl?.clearValidators();
        }
        passingMarkControl?.updateValueAndValidity();
    }

    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files?.length) {
            this.selectedFile = input.files[0];
            this.fileError = this.sharedService.validateFile(
                this.selectedFile,
                [
                    'image/jpeg',
                    'image/png',
                    'image/jpg',
                    'image/svg',
                    'image/webp',
                    'application/pdf',
                    'video/mp4',
                    'video/avi',
                    'video/mov',
                ],
                5 * 1024 // 5MB limit
            );
        }
    }

    onContentTypeChange(event: Event) {
        const selectedValue = +(event.target as HTMLSelectElement).value;

        const contentUrlControl = this.contentForm.get('contentUrl');
        if (selectedValue === ContentType.File || selectedValue === ContentType.Image) {
            // File/Image upload - URL is not required
            contentUrlControl?.clearValidators();
            contentUrlControl?.setValue(null);
            contentUrlControl?.updateValueAndValidity();
        } else {
            // URL is required, File is not
            contentUrlControl?.setValidators([Validators.required]);
            contentUrlControl?.updateValueAndValidity();
            contentUrlControl?.setValue(null);

            this.selectedFile = null;
        }
    }

    selectContentType(value: number) {
        this.contentForm.get('contentType')?.setValue(value);
        this.isContentTypeDropdownOpen = false;
        // Trigger the same logic as onContentTypeChange
        const contentUrlControl = this.contentForm.get('contentUrl');
        if (value === ContentType.File || value === ContentType.Image) {
            contentUrlControl?.clearValidators();
            contentUrlControl?.setValue(null);
            contentUrlControl?.updateValueAndValidity();
        } else {
            contentUrlControl?.setValidators([Validators.required]);
            contentUrlControl?.updateValueAndValidity();
            contentUrlControl?.setValue(null);
            this.selectedFile = null;
        }
    }

    selectPassingRequirement(value: number) {
        this.contentForm.get('contentPassingRequirement')?.setValue(value);
        this.isPassingReqDropdownOpen = false;
        // Trigger the same logic as onPassingRequirementChange
        const passingMarkControl = this.contentForm.get('passingMark');
        const isAiChatEnabledControl = this.contentForm.get('isAiChatEnabled');
        const isInstructorChatEnabledControl = this.contentForm.get('isInstructorChatEnabled');

        // Reset toggles first so forced values from a previously-selected
        // requirement (Comment / ConversationalEssay) do not leak over.
        isAiChatEnabledControl?.setValue(false);
        isInstructorChatEnabledControl?.setValue(false);

        if (value == ContentPassingRequirement.Comment) {
            isInstructorChatEnabledControl?.setValue(true);
            isAiChatEnabledControl?.setValue(false);
        } else if (value == ContentPassingRequirement.ConversationalEssay) {
            isAiChatEnabledControl?.setValue(true);
            isInstructorChatEnabledControl?.setValue(false);
        }
        if (value === ContentPassingRequirement.Exam || value === ContentPassingRequirement.AiExam || value === ContentPassingRequirement.ConversationalEssay) {
            passingMarkControl?.setValidators([Validators.required, Validators.min(1), Validators.max(100)]);
        } else {
            passingMarkControl?.clearValidators();
            passingMarkControl?.setValue(null);
        }
        passingMarkControl?.updateValueAndValidity();
    }

    getContentTypeLabel(value: any): string {
        const v = +value;
        const map: Record<number, string> = {
            [ContentType.File]: 'ملف',
            [ContentType.Loom]: 'Loom',
            [ContentType.Vimeo]: 'Vimeo',
            [ContentType.Image]: 'صورة',
            [ContentType.Website]: 'موقع ويب',
            [ContentType.YouTube]: 'YouTube',
        };
        return map[v] || 'اختر نوع المحتوى';
    }

    getContentTypeIcon(value: any): string {
        const v = +value;
        const map: Record<number, string> = {
            [ContentType.File]: 'bx bx-file',
            [ContentType.Loom]: 'bx bx-video',
            [ContentType.Vimeo]: 'bx bx-play-circle',
            [ContentType.Image]: 'bx bx-image',
            [ContentType.Website]: 'bx bx-globe',
            [ContentType.YouTube]: 'bx bxl-youtube',
        };
        return map[v] || 'bx bx-chevron-down';
    }

    getPassingReqLabel(value: any): string {
        const v = +value;
        const map: Record<number, string> = {
            [ContentPassingRequirement.Exam]: 'امتحان',
            [ContentPassingRequirement.Comment]: 'تعليق',
            [ContentPassingRequirement.Manually]: 'يدوي',
            [ContentPassingRequirement.AiExam]: 'امتحان ذكي',
            [ContentPassingRequirement.ConversationalEssay]: 'اختبار تحاوري مقالي (CPS)',
        };
        return map[v] || 'اختر شرط النجاح';
    }

    getPassingReqIcon(value: any): string {
        const v = +value;
        const map: Record<number, string> = {
            [ContentPassingRequirement.Exam]: 'bx bx-edit',
            [ContentPassingRequirement.Comment]: 'bx bx-message-dots',
            [ContentPassingRequirement.Manually]: 'bx bx-user-check',
            [ContentPassingRequirement.AiExam]: 'bx bx-brain',
            [ContentPassingRequirement.ConversationalEssay]: 'bx bx-chat',
        };
        return map[v] || 'bx bx-chevron-down';
    }

    onPassingRequirementChange(event: Event) {
        const selectedValue = +(event.target as HTMLSelectElement).value;
        const passingMarkControl = this.contentForm.get('passingMark');
        const isAiChatEnabledControl = this.contentForm.get('isAiChatEnabled');
        const isInstructorChatEnabledControl = this.contentForm.get(
            'isInstructorChatEnabled'
        );

        if (selectedValue == ContentPassingRequirement.Comment) {
            isInstructorChatEnabledControl?.setValue(true);
            isAiChatEnabledControl?.setValue(false);
        } else if (
            selectedValue == ContentPassingRequirement.ConversationalEssay
        ) {
            isAiChatEnabledControl?.setValue(true);
            isInstructorChatEnabledControl?.setValue(false);
        }

        if (
            selectedValue === ContentPassingRequirement.Exam ||
            selectedValue === ContentPassingRequirement.AiExam ||
            selectedValue === ContentPassingRequirement.ConversationalEssay
        ) {
            passingMarkControl?.setValidators([
                Validators.required,
                Validators.min(1),
                Validators.max(100),
            ]);
        } else {
            passingMarkControl?.clearValidators();
            passingMarkControl?.setValue(null);
        }

        passingMarkControl?.updateValueAndValidity();
    }

    onInstructorChatToggle(event: Event): void {
        const checkbox = event.target as HTMLInputElement;
        const currentPassingRequirement = this.contentForm.get(
            'contentPassingRequirement'
        )?.value;
        // If trying to turn OFF instructor chat while Comment is selected
        if (
            !checkbox.checked &&
            currentPassingRequirement == ContentPassingRequirement.Comment
        ) {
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

        // Conversational essay must run in AI-only chat mode.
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

    onSubmit(): void {
        if (!this.contentData) return;

        const form = this.contentForm.value;

        // Passing mark required for Exam / AiExam / ConversationalEssay
        const requiresPassingMark =
            form.contentPassingRequirement == ContentPassingRequirement.Exam ||
            form.contentPassingRequirement == ContentPassingRequirement.AiExam ||
            form.contentPassingRequirement == ContentPassingRequirement.ConversationalEssay;
        if (
            requiresPassingMark &&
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

        if (!this.contentForm.valid) {
            this.contentForm.markAllAsTouched();
            this.toastr.error('يرجى ملء جميع الحقول المطلوبة بشكل صحيح', 'خطأ');
            return;
        }

        this.isSubmitting = true;
        const formData = new FormData();

        // form.contentUrl = this.oldContentUrl;

        // Add content ID for update
        formData.append('Id', this.contentData.id.toString());
        formData.append('Title', form.title);
        formData.append('ContentType', form.contentType.toString());
        formData.append('RequiredEffort', form.requiredEffort ?? '');
        formData.append('Minutes', form.minutes.toString());
        formData.append('Index', form.index.toString());
        const isConversationalEssay =
            form.contentPassingRequirement ==
            ContentPassingRequirement.ConversationalEssay;
        const aiChatEnabled = isConversationalEssay
            ? true
            : !!form.isAiChatEnabled;
        const instructorChatEnabled = isConversationalEssay
            ? false
            : !!form.isInstructorChatEnabled;
        formData.append('IsAiChatEnabled', aiChatEnabled.toString());
        if (form.sectionId) {
            // SectionId handled separately via move API
        }
        formData.append(
            'IsInstructorChatEnabled',
            instructorChatEnabled.toString()
        );
        formData.append(
            'ContentPassingRequirement',
            form.contentPassingRequirement.toString()
        );

        if (form.manualPassingInstructions) {
            formData.append('ManualPassingInstructions', form.manualPassingInstructions);
        }

        if (
            (form.passingMark &&
                form.contentPassingRequirement ==
                    ContentPassingRequirement.Exam) ||
            form.contentPassingRequirement == ContentPassingRequirement.AiExam ||
            form.contentPassingRequirement == ContentPassingRequirement.ConversationalEssay
        )
            formData.append('PassMark', form.passingMark.toString());
        if (form.textContent && !this.selectedFile) formData.append('ContentText', form.textContent);
        if (form.contentUrl) formData.append('ContentUrl', form.contentUrl);
        if (this.selectedFile) {
            formData.append('File', this.selectedFile);
            // Send empty ContentText when uploading a new file — let backend regenerate it
            formData.append('ContentText', '');
        }

        const contentType = +form.contentType;

        if ((contentType === ContentType.File || contentType === ContentType.Image) && !this.selectedFile)
            formData.append('ContentUrl', this.oldContentUrl);

        this.contentService.updateContent(formData).subscribe({
            next: () => {
                this.moveContentIfNeeded();
            },
            error: (err) => {
                console.error('Error updating content:', err);
                this.isSubmitting = false;
            },
        });
    }
    resetForm(): void {
        this.populateForm(); // Reset to original data
        this.selectedFile = null;
        this.fileError = null;
    }

    private moveContentIfNeeded(): void {
        const newSectionId = this.contentForm.get('sectionId')?.value;
        if (newSectionId && this.originalSectionId && newSectionId !== this.originalSectionId && this.contentData) {
            this.isMoving = true;
            this.contentService.moveContentToSection(this.contentData.id, newSectionId).subscribe({
                next: () => {
                    this.originalSectionId = newSectionId;
                    this.selectedSectionId = newSectionId;
                    this.isMoving = false;
                    this.toastr.success('تم نقل المحتوى إلى القسم الجديد بنجاح');
                    this.saveMainAssetIfNeeded();
                },
                error: (err) => {
                    console.error('Error moving content:', err);
                    this.isMoving = false;
                    this.toastr.error('حدث خطأ أثناء نقل المحتوى');
                    this.saveMainAssetIfNeeded();
                },
            });
        } else {
            this.saveMainAssetIfNeeded();
        }
    }

    goBack(): void {
        this.location.back();
    }

    // ─── Asset Management ─────────────────────────────────────

    loadAssets(): void {
        this.isLoadingAssets = true;
        this.contentService.getContentAssets(this.contentId).subscribe({
            next: (assets) => {
                console.log('Loaded assets:', assets);
                this.assets = assets || [];
                // Populate main description/audio from last asset
                const lastAsset = this.assets.length > 0 ? this.assets[this.assets.length - 1] : null;
                if (lastAsset) {
                    this.mainAssetId = lastAsset.id;
                    this.mainDescription = lastAsset.description || '';
                    this.originalMainDescription = lastAsset.description || '';
                    this.mainAudioUrl = lastAsset.audioUrl || null;
                    this.mainAudioDeleted = false;
                }
                this.isLoadingAssets = false;
            },
            error: () => {
                this.isLoadingAssets = false;
            },
        });
    }

    onAssetFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files?.length) {
            this.assetFile = input.files[0];
            this.assetFileError = this.sharedService.validateFile(
                this.assetFile,
                [
                    'image/jpeg',
                    'image/png',
                    'image/jpg',
                    'image/webp',
                    'application/pdf',
                ],
                10000 // 10MB
            );
        }
    }

    onAssetAudioSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files?.length) {
            this.assetAudioFile = input.files[0];
            this.assetAudioError = this.sharedService.validateFile(
                this.assetAudioFile,
                ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4'],
                50000 // 50MB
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
                this.assetAudioFile = new File([blob], `recording.${ext}`, {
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
        this.assetAudioFile = null;
        if (this.recordedAudioUrl) {
            URL.revokeObjectURL(this.recordedAudioUrl);
            this.recordedAudioUrl = null;
        }
        this.recordingTime = '00:00';
    }

    uploadAsset(): void {
        if (!this.assetFile && !this.assetAudioFile && !this.assetDescription.trim()) {
            this.toastr.warning('يرجى إدخال وصف أو اختيار ملف أو تسجيل صوتي', 'تنبيه');
            return;
        }
        if (this.assetFileError || this.assetAudioError) return;

        this.isUploadingAsset = true;
        const formData = new FormData();

        if (this.assetFile) {
            formData.append('file', this.assetFile);
            formData.append('assetType', 'Image');
        }
        if (this.assetAudioFile) {
            formData.append('audio', this.assetAudioFile);
        }
        if (this.assetDescription.trim()) {
            formData.append('description', this.assetDescription.trim());
        }
        formData.append('indx', this.assets.length.toString());

        this.contentService.uploadContentAsset(this.contentId, formData).subscribe({
            next: (asset) => {
                if (asset) {
                    this.assets.push(asset);
                }
                this.resetAssetForm();
                this.isUploadingAsset = false;
                this.toastr.success('تم رفع المحتوى بنجاح', 'نجاح');
            },
            error: () => {
                this.isUploadingAsset = false;
                this.toastr.error('حدث خطأ أثناء رفع المحتوى', 'خطأ');
            },
        });
    }

    deleteAsset(assetId: number): void {
        this.contentService.deleteContentAsset(this.contentId, assetId).subscribe({
            next: () => {
                this.assets = this.assets.filter((a) => a.id !== assetId);
                this.toastr.success('تم حذف العنصر بنجاح', 'نجاح');
            },
            error: () => {
                this.toastr.error('حدث خطأ أثناء الحذف', 'خطأ');
            },
        });
    }

    private resetAssetForm(): void {
        this.assetFile = null;
        this.assetAudioFile = null;
        this.assetDescription = '';
        this.assetFileError = null;
        this.assetAudioError = null;
        this.removeRecordedAudio();
    }

    // ─── Main Description/Audio Methods ──────────────────────

    onMainAudioSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files?.length) {
            this.mainAudioFile = input.files[0];
            this.mainAudioError = this.sharedService.validateFile(
                this.mainAudioFile,
                ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4'],
                50000
            );
        }
    }

    async startMainRecording(): Promise<void> {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mainMediaRecorder = new MediaRecorder(stream, {
                mimeType: this.getSupportedMimeType(),
            });
            this.mainAudioChunks = [];

            this.mainMediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) this.mainAudioChunks.push(event.data);
            };

            this.mainMediaRecorder.onstop = () => {
                const blob = new Blob(this.mainAudioChunks, { type: this.getSupportedMimeType() });
                const ext = this.getSupportedMimeType().includes('webm') ? 'webm' : 'mp4';
                this.mainAudioFile = new File([blob], `recording.${ext}`, { type: this.getSupportedMimeType() });
                this.mainRecordedAudioUrl = URL.createObjectURL(blob);
                stream.getTracks().forEach((t) => t.stop());
            };

            this.mainMediaRecorder.start();
            this.isMainRecording = true;
            this.mainRecordingStartTime = Date.now();
            this.mainRecordingInterval = setInterval(() => {
                const elapsed = Math.floor((Date.now() - this.mainRecordingStartTime) / 1000);
                const mins = Math.floor(elapsed / 60).toString().padStart(2, '0');
                const secs = (elapsed % 60).toString().padStart(2, '0');
                this.mainRecordingTime = `${mins}:${secs}`;
            }, 1000);
        } catch {
            this.toastr.error('لم يتم السماح بالوصول إلى الميكروفون', 'خطأ');
        }
    }

    stopMainRecording(): void {
        if (this.mainMediaRecorder && this.isMainRecording) {
            this.mainMediaRecorder.stop();
            this.isMainRecording = false;
            clearInterval(this.mainRecordingInterval);
        }
    }

    removeMainAudio(): void {
        // Track if user explicitly removed existing server audio
        if (this.mainAudioUrl) {
            this.mainAudioDeleted = true;
        }
        this.mainAudioFile = null;
        this.mainAudioUrl = null;
        if (this.mainRecordedAudioUrl) {
            URL.revokeObjectURL(this.mainRecordedAudioUrl);
            this.mainRecordedAudioUrl = null;
        }
        this.mainRecordingTime = '00:00';
    }

    private saveMainAssetIfNeeded(): void {
        // Only relevant for File/Image content types
        const ct = +this.contentForm.get('contentType')?.value;
        if (ct !== ContentType.File && ct !== ContentType.Image) {
            this.finishSubmit();
            return;
        }

        const hasNewAudio = !!this.mainAudioFile;
        const descriptionChanged = this.mainDescription.trim() !== this.originalMainDescription.trim();

        // If nothing changed about description/audio, skip asset save
        if (!hasNewAudio && !this.mainAudioDeleted && !descriptionChanged) {
            this.finishSubmit();
            return;
        }

        this.isSavingMain = true;

        if (this.mainAssetId) {
            // Need to preserve old audio if user didn't change/delete it
            const needPreserveAudio = !hasNewAudio && !this.mainAudioDeleted && !!this.mainAudioUrl;

            if (needPreserveAudio) {
                // Fetch existing audio blob before deleting, so we can re-upload it
                this.fetchAudioBlob(this.mainAudioUrl!).then((audioBlob) => {
                    if (audioBlob) {
                        const ext = this.mainAudioUrl!.split('.').pop() || 'webm';
                        this.mainAudioFile = new File([audioBlob], `preserved-audio.${ext}`, {
                            type: audioBlob.type || 'audio/webm',
                        });
                    }
                    this.deleteAndRecreateAsset();
                }).catch(() => {
                    this.deleteAndRecreateAsset();
                });
            } else {
                this.deleteAndRecreateAsset();
            }
        } else {
            this.createMainAsset();
        }
    }

    private deleteAndRecreateAsset(): void {
        this.contentService.deleteContentAsset(this.contentId, this.mainAssetId!, true).subscribe({
            next: () => {
                this.mainAssetId = null;
                this.createMainAsset();
            },
            error: () => {
                this.mainAssetId = null;
                this.createMainAsset();
            },
        });
    }

    private async fetchAudioBlob(url: string): Promise<Blob | null> {
        try {
            const response = await fetch(url);
            if (response.ok) return await response.blob();
            return null;
        } catch {
            return null;
        }
    }

    private finishSubmit(): void {
        this.isSubmitting = false;
        this.isSavingMain = false;
        this.toastr.success('تم حفظ التعديلات بنجاح', 'نجاح');
        // Reload fresh data from server (getContentData will call initializeForm with new data)
        this.getContentData();
        this.loadAssets();
    }

    private createMainAsset(): void {
        const formData = new FormData();
        const hasDescription = this.mainDescription.trim().length > 0;
        const hasAudio = !!this.mainAudioFile;

        if (hasDescription) {
            formData.append('description', this.mainDescription.trim());
        }
        if (hasAudio) {
            formData.append('audio', this.mainAudioFile!);
        }
        formData.append('indx', '0');

        // If no description and no audio, nothing to create
        if (!hasDescription && !hasAudio) {
            this.finishSubmit();
            return;
        }

        this.contentService.uploadContentAsset(this.contentId, formData).subscribe({
            next: (asset) => {
                if (asset) {
                    this.mainAssetId = asset.id;
                    this.mainAudioUrl = asset.audioUrl || null;
                    this.mainRecordedAudioUrl = null;
                    this.mainAudioFile = null;
                    this.mainAudioDeleted = false;
                    this.originalMainDescription = asset.description || '';
                }
                this.finishSubmit();
            },
            error: () => {
                this.isSavingMain = false;
                this.isSubmitting = false;
                this.toastr.error('حدث خطأ أثناء حفظ الوصف والشرح الصوتي', 'خطأ');
            },
        });
    }
}
