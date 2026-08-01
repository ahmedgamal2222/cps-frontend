import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { FormsService } from '../../services/forms.service';
import { AttachedPixelService, AttachedPixel, CreatePixelRequest } from '../../services/attached-pixel.service';
import {
    CoachingFormDetails,
    FIELD_TYPE_LABELS,
    FormDeliveryStatus,
    FormField,
    FormFieldType,
    FormRegistration,
    LandingBlock,
    LandingBlockItem,
    LandingBlockType,
    LANDING_BLOCK_LABELS,
    AddLandingBlockPayload,
    RegistrationDelivery,
    ScheduledMessage,
} from '../../models/form/forms';

interface MessageDraft {
    id?: number;
    subject: string;
    body: string;
    order: number;
    days: number;
    hours: number;
    minutes: number;
    editing: boolean;
    /** Flags: 1=Email 2=WhatsApp 4=SMS — can combine */
    deliveryChannels: number;
}

@Component({
    selector: 'app-form-dashboard',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        RouterModule,
        InnerPageBannerComponent,
        NgxSpinnerModule,
    ],
    templateUrl: './form-dashboard.component.html',
    styleUrls: ['./form-dashboard.component.scss'],
})
export class FormDashboardComponent implements OnInit, AfterViewChecked {
    formId!: number;
    details: CoachingFormDetails | null = null;
    registrations: FormRegistration[] = [];
    isLoading = false;
    activeTab: 'info' | 'messages' | 'fields' | 'subscribers' | 'landing' | 'pixels' = 'info';

    // Pixels
    pixels: AttachedPixel[] = [];
    pixelsLoading = false;
    pixelsSubmitting = false;
    pixelsEditingId: number | null = null;
    pixelTypes = [
        { value: 'Facebook', label: '📘 Facebook Pixel' },
        { value: 'LinkedIn', label: '🔵 LinkedIn Insight Tag' },
        { value: 'Twitter', label: '🐦 Twitter Pixel (X)' },
        { value: 'Google', label: '🔍 Google Analytics' },
        { value: 'Custom', label: '⚙️ Custom Pixel' }
    ];
    newPixel: CreatePixelRequest = {
        pixelType: 'Facebook',
        displayName: '',
        pixelCode: '',
        isActive: true,
        notes: ''
    };
    editPixel: Partial<CreatePixelRequest> = {};

    @ViewChild('draftEditor')    draftEditorRef?:  ElementRef<HTMLElement>;
    @ViewChild('lbNewEditor')    lbNewEditorRef?:  ElementRef<HTMLElement>;
    @ViewChild('addBlockSection') addBlockRef?:     ElementRef<HTMLElement>;
    @ViewChild('blockListSection') blockListRef?:   ElementRef<HTMLElement>;
    private draftEditorInited = false;
    lbEditorInited = false;

    /** id of last added block — used for scroll-to-new highlight */
    lastAddedBlockId: number | null = null;

    // info edit form
    edit = { title: '', description: '', isActive: true, showWhatsappCheckbox: true };
    savingInfo = false;

    // new message draft
    draft: MessageDraft = this.makeEmptyDraft();

    // ── Fields ──────────────────────────────────────────────
    fieldTypes = Object.values(FormFieldType).filter(v => typeof v === 'number') as FormFieldType[];
    fieldTypeLabels = FIELD_TYPE_LABELS;
    FormFieldType = FormFieldType;

    newField = { label: '', placeholder: '', fieldType: FormFieldType.Text, options: '', isRequired: true };

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private formsService: FormsService,
        private pixelService: AttachedPixelService,
        private spinner: NgxSpinnerService,
        private toastr: ToastrService,
        private cdr: ChangeDetectorRef
    ) {}

    scrollToAddForm() {
        this.addBlockRef?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    scrollToBlockList() {
        this.blockListRef?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    ngOnInit(): void {
        this.formId = Number(this.route.snapshot.paramMap.get('id'));
        if (!this.formId) {
            this.router.navigate(['/my-forms']);
            return;
        }
        this.loadDetails();
        this.loadRegistrations();
    }

    ngAfterViewChecked() {
        // Set innerHTML once for draftEditor when it appears in DOM
        if (this.draftEditorRef?.nativeElement && !this.draftEditorInited) {
            this.draftEditorInited = true;
            this.draftEditorRef.nativeElement.innerHTML = this.draft.body ?? '';
        }
        // Init landing block RTE editor when it appears
        if (this.lbNewEditorRef?.nativeElement && !this.lbEditorInited) {
            this.lbEditorInited = true;
            this.lbNewEditorRef.nativeElement.innerHTML = this.newBlock.content ?? '';
        }
    }

    /** Call this to load existing HTML into any editor div without re-binding */
    initEditorEl(el: HTMLElement | null | undefined, html: string) {
        if (el) el.innerHTML = html ?? '';
    }

    setTab(t: 'info' | 'messages' | 'fields' | 'subscribers' | 'landing' | 'pixels') {
        this.activeTab = t;
        if (t === 'subscribers' && !this.registrations.length) this.loadRegistrations();
        if (t === 'pixels' && !this.pixels.length) this.loadPixels();
    }

    loadDetails() {
        this.isLoading = true;
        this.spinner.show();
        this.formsService.getFormDetails(this.formId).subscribe({
            next: (data) => {
                this.spinner.hide();
                this.isLoading = false;
                if (data) {
                    this.details = data;
                    this.edit = {
                        title: data.title,
                        description: data.description ?? '',
                        isActive: data.isActive,
                        showWhatsappCheckbox: data.showWhatsappCheckbox ?? true,
                    };
                    this.draft = this.makeEmptyDraft();
                }
            },
            error: () => {
                this.spinner.hide();
                this.isLoading = false;
                this.toastr.error('تعذر تحميل بيانات الاستمارة');
            },
        });
    }

    saveInfo(form: NgForm) {
        if (form.invalid || !this.details) return;
        this.savingInfo = true;
        this.spinner.show();
        this.formsService
            .editForm({
                id: this.formId,
                title: this.edit.title.trim(),
                description: this.edit.description?.trim() || undefined,
                isActive: this.edit.isActive,
                showWhatsappCheckbox: this.edit.showWhatsappCheckbox,
            })
            .subscribe({
                next: () => {
                    this.spinner.hide();
                    this.savingInfo = false;
                    this.toastr.success('تم حفظ التعديلات');
                    if (this.details) {
                        this.details.title = this.edit.title;
                        this.details.description = this.edit.description;
                        this.details.isActive = this.edit.isActive;
                        this.details.showWhatsappCheckbox = this.edit.showWhatsappCheckbox;
                    }
                },
                error: (err) => {
                    this.spinner.hide();
                    this.savingInfo = false;
                    this.toastr.error(err?.error?.message || 'فشل الحفظ');
                },
            });
    }

    deleteForm() {
        if (!this.details) return;
        if (!confirm(`حذف الاستمارة "${this.details.title}"؟`)) return;
        this.spinner.show();
        this.formsService.deleteForm(this.formId).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم الحذف');
                this.router.navigate(['/my-forms']);
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل الحذف');
            },
        });
    }

    // ──────────────────────────────────────────────────────────
    // Form Fields
    // ──────────────────────────────────────────────────────────

    addField(form: NgForm) {
        if (form.invalid) { form.control.markAllAsTouched(); return; }
        this.spinner.show();
        this.formsService.addField({
            formId: this.formId,
            label: this.newField.label.trim(),
            placeholder: this.newField.placeholder?.trim() || undefined,
            fieldType: +this.newField.fieldType as FormFieldType,
            options: this.newField.options?.trim() || undefined,
            isRequired: this.newField.isRequired,
        }).subscribe({
            next: (res) => {
                this.spinner.hide();
                this.toastr.success('تم إضافة الحقل');
                if (res && this.details) {
                    this.details.fields = [
                        ...(this.details.fields ?? []),
                        {
                            id: res.id,
                            coachingFormId: this.formId,
                            label: this.newField.label.trim(),
                            placeholder: this.newField.placeholder?.trim(),
                            fieldType: this.newField.fieldType,
                            options: this.newField.options?.trim(),
                            isRequired: this.newField.isRequired,
                            isDefault: false,
                            order: res.order,
                        },
                    ].sort((a, b) => a.order - b.order);
                }
                this.newField = { label: '', placeholder: '', fieldType: FormFieldType.Text, options: '', isRequired: true };
                form.resetForm(this.newField);
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل الإضافة');
            },
        });
    }

    startEditField(f: FormField) {
        if (!this.details) return;
        this.details.fields.forEach(x => x.__editing = false);
        f.__editing = true;
        f.__draft = {
            label: f.label,
            placeholder: f.placeholder ?? '',
            fieldType: f.fieldType,
            options: f.options ?? '',
            isRequired: f.isRequired,
        };
    }

    cancelEditField(f: FormField) {
        f.__editing = false;
        f.__draft = undefined;
    }

    saveEditField(f: FormField) {
        const d = f.__draft;
        if (!d) return;
        this.spinner.show();
        this.formsService.editField({
            fieldId: f.id,
            label: d.label.trim(),
            placeholder: d.placeholder?.trim() || undefined,
            fieldType: +d.fieldType as FormFieldType,
            options: d.options?.trim() || undefined,
            isRequired: d.isRequired,
        }).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم التحديث');
                f.label = d.label.trim();
                f.placeholder = d.placeholder?.trim();
                f.fieldType = d.fieldType;
                f.options = d.options?.trim();
                f.isRequired = d.isRequired;
                f.__editing = false;
                f.__draft = undefined;
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل التحديث');
            },
        });
    }

    deleteField(f: FormField) {
        if (f.isDefault) {
            this.toastr.warning('لا يمكن حذف الحقول الثابتة');
            return;
        }
        if (!confirm(`حذف الحقل "${f.label}"؟`)) return;
        this.spinner.show();
        this.formsService.deleteField(f.id).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم الحذف');
                if (this.details) {
                    this.details.fields = this.details.fields.filter(x => x.id !== f.id);
                }
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل الحذف');
            },
        });
    }

    moveField(f: FormField, dir: -1 | 1) {
        if (!this.details) return;
        const list = [...this.details.fields].sort((a, b) => a.order - b.order);
        const idx = list.findIndex(x => x.id === f.id);
        const target = idx + dir;
        if (target < 0 || target >= list.length) return;
        const swap = list[target];
        const a = f.order, b = swap.order;
        const reordered = list.map((x, i) => {
            if (x.id === f.id) return list[target].id;
            if (x.id === swap.id) return f.id;
            return x.id;
        });
        this.spinner.show();
        this.formsService.reorderFields({ formId: this.formId, fieldIds: reordered }).subscribe({
            next: () => {
                this.spinner.hide();
                f.order = b; swap.order = a;
                this.details!.fields = [...this.details!.fields].sort((x, y) => x.order - y.order);
            },
            error: () => { this.spinner.hide(); this.toastr.error('فشل الترتيب'); },
        });
    }

    fieldTypeLabel(t: FormFieldType) {
        return this.fieldTypeLabels[t] ?? 'نص';
    }

    isSelectType(t: FormFieldType) {
        return t === FormFieldType.Select;
    }

    /**
     * حقول التأكيد (بريد + هاتف) — تُخفى من لائحة المدرب
     * لأنها تُدار تلقائياً من قبل النظام
     */
    isAutoManagedField(f: { label?: string }): boolean {
        return !!f.label?.includes('تأكيد');
    }

    get userFieldsCount(): number {
        return this.details?.fields.filter(f => !this.isAutoManagedField(f)).length ?? 0;
    }

    // ──────────────────────────────────────────────────────────
    // Messages
    // ──────────────────────────────────────────────────────────
    private makeEmptyDraft(): MessageDraft {
        const nextOrder = (this.details?.scheduledMessages?.length ?? 0) + 1;
        return { subject: '', body: '', order: nextOrder, days: 0, hours: 0, minutes: 0, editing: false, deliveryChannels: 3 };
    }

    // ── Broadcast ────────────────────────────────────────────
    showBroadcastPanel = false;
    broadcastSending = false;
    broadcastDraft: MessageDraft = { subject: '', body: '', order: 0, days: 0, hours: 0, minutes: 0, editing: false, deliveryChannels: 3 };

    openBroadcast() {
        this.broadcastDraft = { subject: '', body: '', order: 0, days: 0, hours: 0, minutes: 0, editing: false, deliveryChannels: 3 };
        this.showBroadcastPanel = true;
        setTimeout(() => {
            const el = document.querySelector<HTMLElement>('#broadcastEditorEl');
            if (el) el.innerHTML = '';
        });
    }
    closeBroadcast() { this.showBroadcastPanel = false; }

    sendBroadcast() {
        if (!this.broadcastDraft.subject?.trim()) { this.toastr.warning('عنوان الرسالة مطلوب'); return; }
        if (!this.broadcastDraft.body?.trim())    { this.toastr.warning('نص الرسالة مطلوب'); return; }
        if (!this.broadcastDraft.deliveryChannels){ this.toastr.warning('اختر قناة إرسال واحدة على الأقل'); return; }
        if (!confirm(`سيتم إرسال الرسالة الآن لجميع المتقدمين. هل أنت متأكد؟`)) return;

        this.broadcastSending = true;
        this.spinner.show();
        this.formsService.broadcastMessage({
            formId: this.formId,
            subject: this.broadcastDraft.subject.trim(),
            body: this.broadcastDraft.body,
            deliveryChannels: this.broadcastDraft.deliveryChannels,
        }).subscribe({
            next: (res: any) => {
                this.spinner.hide();
                this.broadcastSending = false;
                this.toastr.success(res?.message || 'تم إرسال الرسالة بنجاح');
                this.showBroadcastPanel = false;
            },
            error: (err) => {
                this.spinner.hide();
                this.broadcastSending = false;
                this.toastr.error(err?.error?.message || 'فشل الإرسال');
            },
        });
    }

    // ── WYSIWYG helpers ──────────────────────────────────────
    execCmd(cmd: string, value?: string) {
        document.execCommand(cmd, false, value);
    }

    insertLink(_forEdit: boolean) {
        const url = prompt('أدخل الرابط:');
        if (url) document.execCommand('createLink', false, url);
    }

    onEditorFocus(_event: FocusEvent) {
        document.execCommand('defaultParagraphSeparator', false, 'p');
    }

    onBodyInput(event: Event, target: { body: string }) {
        target.body = (event.target as HTMLElement).innerHTML;
    }

    onLbContentInput(event: Event) {
        this.newBlock.content = (event.target as HTMLElement).innerHTML;
    }

    addMessage(form: NgForm) {
        if (form.invalid) {
            form.control.markAllAsTouched();
            return;
        }
        if (!this.draft.body?.trim()) {
            this.toastr.warning('نص الرسالة مطلوب');
            return;
        }
        const offset = this.toMinutes(this.draft);
        const nextOrder = (this.details?.scheduledMessages?.length ?? 0) + 1;
        this.spinner.show();
        this.formsService
            .addMessage({
                coachingFormId: this.formId,
                subject: this.draft.subject.trim(),
                body: this.draft.body,
                order: nextOrder,
                offsetMinutes: offset,
                deliveryChannels: this.draft.deliveryChannels || 3,
            })
            .subscribe({
                next: (msg) => {
                    this.spinner.hide();
                    this.toastr.success('تم إضافة الرسالة');
                    if (msg && this.details) {
                        this.details.scheduledMessages = [
                            ...(this.details.scheduledMessages ?? []),
                            msg,
                        ].sort((a, b) => a.order - b.order);
                    }
                    this.draft = this.makeEmptyDraft();
                    this.draftEditorInited = false; // allow ngAfterViewChecked to reset editor
                    form.resetForm();
                    // أعد ضبط الترتيب بعد الإضافة
                    this.draft.order = (this.details?.scheduledMessages?.length ?? 0) + 1;
                },
                error: (err) => {
                    this.spinner.hide();
                    this.toastr.error(err?.error?.message || 'فشل الإضافة');
                },
            });
    }

    /** Toggle a delivery channel flag on a draft */
    toggleChannel(target: { deliveryChannels: number }, flag: number) {
        target.deliveryChannels ^= flag;
        if (target.deliveryChannels === 0) target.deliveryChannels = flag; // always keep ≥1
    }

    hasChannel(channels: number, flag: number): boolean { return (channels & flag) === flag; }

    startEdit(m: ScheduledMessage) {
        if (!this.details) return;
        this.details.scheduledMessages.forEach((x) => (x.__editing = false));
        m.__editing = true;
        m.__draft = {
            subject: m.subject,
            body: m.body,
            order: m.order,
            ...this.fromMinutes(m.offsetMinutes),
            deliveryChannels: m.deliveryChannels ?? 3,
        };
        setTimeout(() => {
            const el = document.querySelector<HTMLElement>(`#editEditor_${m.id}`);
            if (el) el.innerHTML = m.body ?? '';
        });
    }

    cancelEdit(m: ScheduledMessage) {
        m.__editing = false;
        m.__draft = undefined;
    }

    saveEdit(m: ScheduledMessage) {
        const d = m.__draft;
        if (!d) return;
        const payload = {
            id: m.id,
            subject: d.subject.trim(),
            body: d.body,
            order: d.order,
            offsetMinutes: this.toMinutes(d),
            deliveryChannels: d.deliveryChannels ?? 3,
        };
        this.spinner.show();
        this.formsService.editMessage(payload).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم التحديث');
                m.subject = payload.subject;
                m.body = payload.body;
                m.order = payload.order;
                m.offsetMinutes = payload.offsetMinutes;
                m.__editing = false;
                m.__draft = undefined;
                if (this.details) {
                    this.details.scheduledMessages = [...this.details.scheduledMessages].sort(
                        (a, b) => a.order - b.order
                    );
                }
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل التحديث');
            },
        });
    }

    deleteMessage(m: ScheduledMessage) {
        if (!confirm('حذف هذه الرسالة؟')) return;
        this.spinner.show();
        this.formsService.deleteMessage(m.id).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم الحذف');
                if (this.details) {
                    this.details.scheduledMessages = this.details.scheduledMessages.filter(
                        (x) => x.id !== m.id
                    );
                }
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل الحذف');
            },
        });
    }

    moveMessage(m: ScheduledMessage, direction: -1 | 1) {
        if (!this.details) return;
        const list = [...this.details.scheduledMessages].sort((a, b) => a.order - b.order);
        const idx = list.findIndex((x) => x.id === m.id);
        const target = idx + direction;
        if (target < 0 || target >= list.length) return;
        const swap = list[target];
        const a = m.order;
        const b = swap.order;
        const items = [
            { id: m.id, order: b },
            { id: swap.id, order: a },
        ];
        this.spinner.show();
        this.formsService
            .reorderMessages({ coachingFormId: this.formId, items })
            .subscribe({
                next: () => {
                    this.spinner.hide();
                    m.order = b;
                    swap.order = a;
                    this.details!.scheduledMessages = [...this.details!.scheduledMessages].sort(
                        (x, y) => x.order - y.order
                    );
                },
                error: () => {
                    this.spinner.hide();
                    this.toastr.error('فشل الترتيب');
                },
            });
    }

    private toMinutes(d: { days: number; hours: number; minutes: number }) {
        const days = Math.max(0, +d.days || 0);
        const hours = Math.max(0, +d.hours || 0);
        const mins = Math.max(0, +d.minutes || 0);
        return days * 1440 + hours * 60 + mins;
    }
    private fromMinutes(total: number) {
        const days = Math.floor(total / 1440);
        const rem = total - days * 1440;
        const hours = Math.floor(rem / 60);
        const minutes = rem - hours * 60;
        return { days, hours, minutes };
    }
    formatOffset(total: number): string {
        const { days, hours, minutes } = this.fromMinutes(total);
        const parts = [];
        if (days) parts.push(`${days} يوم`);
        if (hours) parts.push(`${hours} ساعة`);
        if (minutes) parts.push(`${minutes} دقيقة`);
        return parts.length ? `بعد ${parts.join(' و ')}` : 'فور الاستيراد';
    }

    // ── Sharing ──────────────────────────────────────────────
    previewSharePage() {
        if (!this.details) return;
        window.open(this.formsService.buildShareLink(this.details.shareToken), '_blank');
    }

    copyShareLink() {
        if (!this.details) return;
        const link = this.formsService.buildShareLink(this.details.shareToken);
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard
                .writeText(link)
                .then(() => this.toastr.success('تم نسخ الرابط'))
                .catch(() => this.toastr.info(link));
        } else {
            this.toastr.info(link);
        }
    }
    copyCode() {
        if (!this.details) return;
        const v = this.details.formCode.toString();
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard
                .writeText(v)
                .then(() => this.toastr.success('تم نسخ الكود'))
                .catch(() => this.toastr.info(v));
        } else {
            this.toastr.info(v);
        }
    }

    // ── Subscribers ──────────────────────────────────────────
    loadRegistrations() {
        this.spinner.show();
        this.formsService.getRegistrations(this.formId).subscribe({
            next: (data) => {
                this.spinner.hide();
                this.registrations = data ?? [];
            },
            error: () => {
                this.spinner.hide();
                this.toastr.error('تعذر تحميل قائمة المسترِدّين');
            },
        });
    }

    // ── Edit Registration ─────────────────────────────────────
    editingRegistration: (FormRegistration & { __drafts?: Record<number, string> }) | null = null;

    startEditRegistration(r: FormRegistration) {
        const drafts: Record<number, string> = {};
        r.fieldResponses.forEach(fr => { drafts[fr.fieldId] = fr.value ?? ''; });
        this.editingRegistration = { ...r, __drafts: drafts };
    }

    cancelEditRegistration() {
        this.editingRegistration = null;
    }

    deleteRegistration(r: FormRegistration) {
        if (!confirm(`هل تريد حذف بيانات "${r.userName || r.userEmail || 'هذا المتقدم'}" نهائياً؟`)) return;
        this.spinner.show();
        this.formsService.deleteRegistration(r.id).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم حذف المتقدم');
                this.registrations = this.registrations.filter(x => x.id !== r.id);
                if (this.editingRegistration?.id === r.id) this.editingRegistration = null;
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل الحذف');
            },
        });
    }

    saveRegistration() {
        if (!this.editingRegistration) return;
        const fieldResponses = Object.entries(this.editingRegistration.__drafts ?? {})
            .map(([fieldId, value]) => ({ fieldId: Number(fieldId), value: value as string }));
        this.spinner.show();
        this.formsService.updateRegistration(this.editingRegistration.id, fieldResponses).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم تحديث بيانات المتقدم');
                // Update local list
                const idx = this.registrations.findIndex(x => x.id === this.editingRegistration!.id);
                if (idx >= 0) {
                    this.registrations[idx].fieldResponses = this.registrations[idx].fieldResponses.map(fr => ({
                        ...fr,
                        value: this.editingRegistration!.__drafts?.[fr.fieldId] ?? fr.value,
                    }));
                }
                this.editingRegistration = null;
            },
            error: (err) => {
                this.spinner.hide();
                this.toastr.error(err?.error?.message || 'فشل التحديث');
            },
        });
    }

    // ──────────────────────────────────────────────────────────
    // Deliveries (per-registration)
    // ──────────────────────────────────────────────────────────
    FormDeliveryStatus = FormDeliveryStatus;

    deliveryStatusLabel(status: FormDeliveryStatus): string {
        switch (status) {
            case FormDeliveryStatus.Pending:   return 'قيد الانتظار';
            case FormDeliveryStatus.Sent:      return 'تم الإرسال';
            case FormDeliveryStatus.Failed:    return 'فشل';
            case FormDeliveryStatus.Cancelled: return 'ملغى';
            default: return 'غير معروف';
        }
    }

    startEditDelivery(d: RegistrationDelivery) {
        d.__editMode = true;
        // Convert UTC to local datetime-local format
        const local = new Date(d.scheduledFor);
        const pad = (n: number) => String(n).padStart(2, '0');
        d.__editDate = `${local.getFullYear()}-${pad(local.getMonth()+1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`;
    }

    cancelEditDelivery(d: RegistrationDelivery) {
        d.__editMode = false;
        d.__editDate = undefined;
    }

    saveDelivery(d: RegistrationDelivery) {
        if (!d.__editDate) return;
        this.spinner.show();
        this.formsService.rescheduleDelivery(d.id, new Date(d.__editDate).toISOString()).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم إعادة الجدولة');
                d.scheduledFor = new Date(d.__editDate!).toISOString();
                d.status = FormDeliveryStatus.Pending;
                d.__editMode = false;
                d.__editDate = undefined;
            },
            error: (err) => { this.spinner.hide(); this.toastr.error(err?.error?.message || 'فشل'); }
        });
    }

    deleteDelivery(r: FormRegistration, d: RegistrationDelivery) {
        if (!confirm(`هل تريد حذف رسالة "${d.subject}"؟`)) return;
        this.spinner.show();
        this.formsService.deleteDelivery(d.id).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم الحذف');
                if (r.deliveries) {
                    r.deliveries = r.deliveries.filter(x => x.id !== d.id);
                }
            },
            error: (err) => { this.spinner.hide(); this.toastr.error(err?.error?.message || 'فشل الحذف'); }
        });
    }

    // ──────────────────────────────────────────────────────────
    // Landing Page Builder
    // ──────────────────────────────────────────────────────────
    LandingBlockType = LandingBlockType;
    landingBlockTypes = Object.values(LandingBlockType).filter(v => typeof v === 'number') as LandingBlockType[];
    landingBlockLabels = LANDING_BLOCK_LABELS;

    btnColorPresets  = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#111827', '#ffffff'];
    textColorPresets = ['#111827', '#374151', '#6b7280', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff'];

    newBlock = this.makeEmptyNewBlock();

    private makeEmptyNewBlock() {
        return {
            blockType:        LandingBlockType.Heading as LandingBlockType,
            content:          '',
            secondaryContent: '',
            mediaUrl:         '',
            alignment:        '',
            textColor:        '',
            bgColor:          '',
            annotationEmoji:  '',
            annotationText:   '',
            annotationTarget: '',
            level:            null as number | null,
            height:           null as number | null,
            targetDate:       '',
            items:            [] as LandingBlockItem[],
            buttonStyle:      'filled',
            buttonColor:      '#6366f1',
        };
    }

    private resetNewBlock() {
        this.newBlock = this.makeEmptyNewBlock();
        this.lbEditorInited = false;
        setTimeout(() => {
            if (this.lbNewEditorRef?.nativeElement) {
                this.lbNewEditorRef.nativeElement.innerHTML = '';
            }
        });
    }

    // Upload state for add-block panel and inline edit
    newBlockUploadMode = false;   // true = file upload, false = URL input
    newBlockUploading  = false;
    editUploadMode: Record<number, boolean> = {};   // blockId → upload mode
    editUploading:  Record<number, boolean> = {};   // blockId → uploading

    addLandingBlock() {
        const t = +this.newBlock.blockType as LandingBlockType;
        const payload: AddLandingBlockPayload = {
            formId:    this.formId,
            blockType: t,
            content:          this.newBlock.content?.trim()          || undefined,
            secondaryContent: this.newBlock.secondaryContent?.trim() || undefined,
            mediaUrl:         this.newBlock.mediaUrl?.trim()         || undefined,
        };
        if (this.newBlock.alignment?.trim())  payload.alignment   = this.newBlock.alignment.trim();
        if (this.newBlock.textColor?.trim())  payload.textColor   = this.newBlock.textColor.trim();
        if (this.newBlock.bgColor?.trim())    payload.bgColor     = this.newBlock.bgColor.trim();
        if ((this.newBlock as any).annotationEmoji?.trim())  payload.annotationEmoji  = (this.newBlock as any).annotationEmoji.trim();
        if ((this.newBlock as any).annotationText?.trim())   payload.annotationText   = (this.newBlock as any).annotationText.trim();
        if ((this.newBlock as any).annotationTarget?.trim()) payload.annotationTarget = (this.newBlock as any).annotationTarget.trim();
        if (this.newBlock.level   != null)    payload.level       = this.newBlock.level;
        if (this.newBlock.height  != null)    payload.height      = this.newBlock.height;
        if (this.newBlock.targetDate?.trim()) payload.targetDate  = this.newBlock.targetDate.trim();
        if (this.newBlock.items?.length)      payload.items       = this.newBlock.items;
        if (t === LandingBlockType.Button) {
            payload.buttonStyle = (this.newBlock as any).buttonStyle || 'filled';
            payload.buttonColor = (this.newBlock as any).buttonColor || '#6366f1';
        }

        const savedType             = t;
        const savedContent          = payload.content;
        const savedSecondaryContent = payload.secondaryContent;
        const savedMediaUrl         = payload.mediaUrl;

        this.spinner.show();
        this.formsService.addLandingBlock(payload).subscribe({
            next: (data: any) => {
                this.spinner.hide();
                this.toastr.success('تم إضافة البلوك');
                if (data && this.details) {
                    const newBlock: LandingBlock = {
                        id:               data.id,
                        coachingFormId:   this.formId,
                        blockType:        (data.blockType != null ? +data.blockType : savedType) as LandingBlockType,
                        order:            data.order,
                        content:          data.content           ?? savedContent,
                        secondaryContent: data.secondaryContent  ?? savedSecondaryContent,
                        mediaUrl:         data.mediaUrl          ?? savedMediaUrl,
                        settings:         data.settings,
                    };
                    this.details.landingBlocks = [...this.details.landingBlocks, newBlock].sort((a, b) => a.order - b.order);
                    this.lastAddedBlockId = data.id;
                    this.cdr.detectChanges();
                    setTimeout(() => {
                        const el = document.getElementById('lb-card-' + data.id);
                        if (el) {
                            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        } else {
                            this.blockListRef?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                        setTimeout(() => { this.lastAddedBlockId = null; }, 2500);
                    }, 150);
                }
                this.resetNewBlock();
                this.newBlockUploadMode = false;
            },
            error: (err) => { this.spinner.hide(); this.toastr.error(err?.error?.message || 'فشل الإضافة'); }
        });
    }

    startEditBlock(b: LandingBlock) {
        if (!this.details) return;
        this.details.landingBlocks.forEach(x => x.__editing = false);
        b.__editing = true;
        b.__draft = {
            content:          b.content          ?? '',
            secondaryContent: b.secondaryContent ?? '',
            mediaUrl:         b.mediaUrl         ?? '',
            alignment:        b.settings?.alignment  ?? '',
            textColor:        b.settings?.textColor  ?? '',
            bgColor:          b.settings?.bgColor    ?? '',
            annotationEmoji:  (b.settings as any)?.annotationEmoji ?? '',
            annotationText:   (b.settings as any)?.annotationText ?? '',
            annotationTarget: (b.settings as any)?.annotationTarget ?? '',
            level:            b.settings?.level      ?? null,
            height:           b.settings?.height     ?? null,
            targetDate:       b.settings?.targetDate ?? '',
            items:            b.settings?.items ? JSON.parse(JSON.stringify(b.settings.items)) : [],
            buttonStyle:      b.settings?.buttonStyle ?? 'filled',
            buttonColor:      b.settings?.buttonColor ?? '#6366f1',
        };
        // Hero: ensure at least one CTA slot so template can bind safely
        if (+b.blockType === LandingBlockType.Hero && !b.__draft!.items.length) {
            b.__draft!.items.push({ title: '', url: '' });
        }
        this.editUploadMode[b.id] = false;
        this.editUploading[b.id]  = false;
    }

    cancelEditBlock(b: LandingBlock) {
        b.__editing = false;
        b.__draft = undefined;
    }

    saveEditBlock(b: LandingBlock) {
        const d = b.__draft;
        if (!d) return;
        this.spinner.show();
        const payload: any = {
            blockId:          b.id,
            content:          d.content?.trim()          || undefined,
            secondaryContent: d.secondaryContent?.trim() || undefined,
            mediaUrl:         d.mediaUrl?.trim()         || undefined,
        };
        if (d.alignment?.trim())  payload.alignment   = d.alignment.trim();
        if (d.textColor?.trim())  payload.textColor   = d.textColor.trim();
        if (d.bgColor?.trim())    payload.bgColor     = d.bgColor.trim();
        if ((d as any).annotationEmoji?.trim())  payload.annotationEmoji  = (d as any).annotationEmoji.trim();
        if ((d as any).annotationText?.trim())   payload.annotationText   = (d as any).annotationText.trim();
        if ((d as any).annotationTarget?.trim()) payload.annotationTarget = (d as any).annotationTarget.trim();
        if (d.level   != null)    payload.level       = d.level;
        if (d.height  != null)    payload.height      = d.height;
        if (d.targetDate?.trim()) payload.targetDate  = d.targetDate.trim();
        if (d.items?.length)      payload.items       = d.items;
        if ((d as any).buttonStyle) payload.buttonStyle = (d as any).buttonStyle;
        if ((d as any).buttonColor) payload.buttonColor = (d as any).buttonColor;

        this.formsService.editLandingBlock(payload).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم التحديث');
                b.content          = d.content?.trim();
                b.secondaryContent = d.secondaryContent?.trim();
                b.mediaUrl         = d.mediaUrl?.trim();
                const hasSettings  = d.alignment || d.textColor || d.bgColor || (d as any).annotationEmoji || (d as any).annotationText || (d as any).annotationTarget || d.level != null || d.height != null || d.targetDate || d.items?.length || (d as any).buttonStyle || (d as any).buttonColor;
                b.settings         = hasSettings ? {
                    alignment:  d.alignment?.trim()  || undefined,
                    textColor:  d.textColor?.trim()  || undefined,
                    bgColor:    d.bgColor?.trim()    || undefined,
                    annotationEmoji: (d as any).annotationEmoji?.trim() || undefined,
                    annotationText: (d as any).annotationText?.trim() || undefined,
                    annotationTarget: (d as any).annotationTarget?.trim() || undefined,
                    level:      d.level               ?? undefined,
                    height:     d.height              ?? undefined,
                    targetDate: d.targetDate?.trim()  || undefined,
                    items:      d.items?.length ? d.items : undefined,
                    buttonStyle:(d as any).buttonStyle || undefined,
                    buttonColor:(d as any).buttonColor || undefined,
                } : undefined;
                b.__editing = false;
                b.__draft   = undefined;
            },
            error: (err) => { this.spinner.hide(); this.toastr.error(err?.error?.message || 'فشل التحديث'); }
        });
    }

    deleteLandingBlock(b: LandingBlock) {
        if (!confirm('حذف هذا البلوك؟')) return;
        this.spinner.show();
        this.formsService.deleteLandingBlock(b.id).subscribe({
            next: () => {
                this.spinner.hide();
                this.toastr.success('تم الحذف');
                if (this.details) {
                    this.details.landingBlocks = this.details.landingBlocks.filter(x => x.id !== b.id);
                }
            },
            error: (err) => { this.spinner.hide(); this.toastr.error(err?.error?.message || 'فشل الحذف'); }
        });
    }

    moveLandingBlock(b: LandingBlock, dir: -1 | 1) {
        if (!this.details) return;
        const list = [...this.details.landingBlocks].sort((a, bl) => a.order - bl.order);
        const idx = list.findIndex(x => x.id === b.id);
        const target = idx + dir;
        if (target < 0 || target >= list.length) return;
        const blockIds = list.map(x => x.id);
        const tmp = blockIds[idx];
        blockIds[idx] = blockIds[target];
        blockIds[target] = tmp;
        this.spinner.show();
        this.formsService.reorderLandingBlocks({ formId: this.formId, blockIds }).subscribe({
            next: () => {
                this.spinner.hide();
                blockIds.forEach((id, i) => {
                    const bl = this.details!.landingBlocks.find(x => x.id === id);
                    if (bl) bl.order = i + 1;
                });
                this.details!.landingBlocks = [...this.details!.landingBlocks].sort((a, bl) => a.order - bl.order);
            },
            error: () => { this.spinner.hide(); this.toastr.error('فشل الترتيب'); }
        });
    }

    landingBlockLabel(t: LandingBlockType) {
        return this.landingBlockLabels[t] ?? 'بلوك';
    }

    needsContent(t: LandingBlockType) {
        return ![LandingBlockType.Image, LandingBlockType.Video, LandingBlockType.Divider, LandingBlockType.Spacer].includes(+t as LandingBlockType);
    }

    contentLabel(t: LandingBlockType): string {
        switch (+t) {
            case LandingBlockType.Heading:      return 'العنوان';
            case LandingBlockType.Text:         return 'النص';
            case LandingBlockType.Button:       return 'نص الزر';
            case LandingBlockType.File:         return 'عنوان الملف';
            case LandingBlockType.Hero:         return 'العنوان الرئيسي';
            case LandingBlockType.Features:     return 'عنوان القسم (اختياري)';
            case LandingBlockType.Testimonials: return 'عنوان قسم الآراء (اختياري)';
            case LandingBlockType.Countdown:    return 'عنوان العداد (اختياري)';
            case LandingBlockType.FAQ:          return 'عنوان الأسئلة (اختياري)';
            case LandingBlockType.Stats:        return 'عنوان الإحصاءات (اختياري)';
            case LandingBlockType.Gallery:      return 'عنوان المعرض (اختياري)';
            case LandingBlockType.Checklist:    return 'عنوان القائمة (اختياري)';
            case LandingBlockType.Quote:        return 'نص الاقتباس';
            default:                            return 'المحتوى / النص';
        }
    }

    needsSecondaryContent(t: LandingBlockType): boolean {
        return [LandingBlockType.Hero, LandingBlockType.Quote].includes(+t as LandingBlockType);
    }

    secondaryContentLabel(t: LandingBlockType): string {
        if (+t === LandingBlockType.Hero)  return 'النص التعريفي (subtitle)';
        if (+t === LandingBlockType.Quote) return 'اسم صاحب الاقتباس';
        return 'المحتوى الثانوي';
    }

    needsHeroMedia(t: LandingBlockType): boolean {
        return +t === LandingBlockType.Hero;
    }

    needsItems(t: LandingBlockType): boolean {
        return [
            LandingBlockType.Features,
            LandingBlockType.Testimonials,
            LandingBlockType.FAQ,
            LandingBlockType.Stats,
            LandingBlockType.Gallery,
            LandingBlockType.Checklist,
        ].includes(+t as LandingBlockType);
    }

    needsCountdown(t: LandingBlockType): boolean {
        return +t === LandingBlockType.Countdown;
    }

    needsHeroCta(t: LandingBlockType): boolean {
        return +t === LandingBlockType.Hero;
    }

    /** Returns a blank item appropriate for the given block type */
    defaultItem(t: LandingBlockType): LandingBlockItem {
        switch (+t) {
            case LandingBlockType.Features:     return { icon: '✨', title: '', text: '' };
            case LandingBlockType.Testimonials: return { name: '', role: '', text: '', rating: 5 };
            case LandingBlockType.FAQ:          return { q: '', a: '' };
            case LandingBlockType.Stats:        return { icon: '', number: '', label: '' };
            case LandingBlockType.Gallery:      return { url: '' };
            case LandingBlockType.Checklist:    return { text: '', checked: false };
            default:                            return { title: '', text: '' };
        }
    }

    addItem(items: LandingBlockItem[], t: LandingBlockType) {
        items.unshift(this.defaultItem(t));
    }

    removeItem(items: LandingBlockItem[], idx: number) {
        items.splice(idx, 1);
    }

    needsMedia(t: LandingBlockType) {
        return [LandingBlockType.Image, LandingBlockType.Video, LandingBlockType.File].includes(+t as LandingBlockType);
    }

    blockTypeDescription(t: LandingBlockType): string {
        switch (+t) {
            case LandingBlockType.Heading:      return 'عنوان بارز يميّز أقسام صفحتك، مثل "من أنا؟" أو "ماذا ستتعلم؟".';
            case LandingBlockType.Text:         return 'فقرة نصية عادية لشرح التفاصيل والمعلومات التفصيلية.';
            case LandingBlockType.Image:        return 'صورة توضيحية برابط URL أو رفع مباشر من جهازك.';
            case LandingBlockType.Video:        return 'مقطع فيديو يوتيوب أو Vimeo — يُدرج باستخدام رابط الفيديو.';
            case LandingBlockType.Divider:      return 'خط فاصل أفقي لتنظيم الأقسام بصرياً.';
            case LandingBlockType.Spacer:       return 'مسافة فارغة لإضافة تباعد بين البلوكات.';
            case LandingBlockType.Button:       return 'زر اتصال بالإجراء (CTA) مع رابط خارجي، مثل "سجل الآن".';
            case LandingBlockType.File:         return 'ملف قابل للتحميل (PDF، Word، Excel...) يمكن الزائر من تنزيله.';
            case LandingBlockType.Hero:         return 'قسم ترحيبي ضخم يحتوي على عنوان رئيسي ونص فرعي وصورة خلفية وزر CTA.';
            case LandingBlockType.Features:     return 'شبكة مميزات/فوائد برموز تعبيرية وعناوين وأوصاف.';
            case LandingBlockType.Testimonials: return 'آراء وشهادات العملاء مع الاسم والمنصب والتقييم.';
            case LandingBlockType.Countdown:    return 'عداد تنازلي نحو تاريخ محدد.';
            case LandingBlockType.FAQ:          return 'أسئلة شائعة قابلة للتوسيع/الطي (accordion).';
            case LandingBlockType.Stats:        return 'إحصاءات وأرقام مبهرة مثل "500+ طالب" أو "95% نجاح".';
            case LandingBlockType.Gallery:      return 'معرض صور متعدد — أضف روابط الصور واحدة تلو الأخرى.';
            case LandingBlockType.Checklist:    return 'قائمة تحقق مرئية تُظهر النقاط المكتملة وغير المكتملة.';
            case LandingBlockType.Quote:        return 'اقتباس مميز مع ذكر صاحبه، مناسب للتحفيز أو إبراز رأي عميل.';
            default:                            return '';
        }
    }

    blockTypeIcon(t: LandingBlockType): string {
        const icons: Record<number, string> = {
            [LandingBlockType.Heading]:      '🔤',
            [LandingBlockType.Text]:         '📝',
            [LandingBlockType.Image]:        '🖼️',
            [LandingBlockType.Video]:        '▶️',
            [LandingBlockType.Divider]:      '➖',
            [LandingBlockType.Spacer]:       '↕️',
            [LandingBlockType.Button]:       '🔘',
            [LandingBlockType.File]:         '📎',
            [LandingBlockType.Hero]:         '🦸',
            [LandingBlockType.Features]:     '⭐',
            [LandingBlockType.Testimonials]: '💬',
            [LandingBlockType.Countdown]:    '⏳',
            [LandingBlockType.FAQ]:          '❓',
            [LandingBlockType.Stats]:        '📊',
            [LandingBlockType.Gallery]:      '🗃️',
            [LandingBlockType.Checklist]:    '✅',
            [LandingBlockType.Quote]:        '❝',
        };
        return icons[+t] ?? '◻️';
    }

    getFileAccept(t: LandingBlockType): string {
        if (+t === LandingBlockType.Image) return 'image/*';
        if (+t === LandingBlockType.Video) return 'video/*';
        if (+t === LandingBlockType.File)  return '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar';
        return '*';
    }

    previewLandingPage() {
        if (!this.details) return;
        const link = this.formsService.buildShareLink(this.details.shareToken);
        window.open(link, '_blank');
    }

    /** Max allowed upload size (must match backend RequestSizeLimit & Cloudflare) */
    readonly MAX_MEDIA_MB = 100;
    private readonly MAX_MEDIA_BYTES = this.MAX_MEDIA_MB * 1024 * 1024;

    private uploadErrorMessage(err: any): string {
        if (err?.status === 413) {
            return `حجم الملف أكبر من الحد المسموح (${this.MAX_MEDIA_MB} ميغابايت)`;
        }
        return err?.error?.message || 'فشل رفع الملف';
    }

    /** Called when user picks a file in the Add-block panel */
    onNewBlockFileChange(event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;
        if (file.size > this.MAX_MEDIA_BYTES) {
            this.toastr.error(`حجم الملف (${(file.size / 1024 / 1024).toFixed(1)} MB) يتجاوز الحد المسموح به وهو ${this.MAX_MEDIA_MB} ميغابايت`);
            input.value = '';
            return;
        }
        // Show instant local preview for images before the upload finishes
        if (file.type.startsWith('image/')) {
            this.newBlock.mediaUrl = URL.createObjectURL(file);
        }
        this.newBlockUploading = true;
        const newBlockUpload$ = this.newBlock.blockType === LandingBlockType.File
            ? this.formsService.uploadLandingFile(file)
            : this.formsService.uploadLandingMedia(file);
        newBlockUpload$.subscribe({
            next: (url) => {
                this.newBlock.mediaUrl = url; // Replace blob URL with permanent server URL
                this.newBlockUploading = false;
                this.toastr.success('تم رفع الملف');
            },
            error: (err) => {
                this.newBlock.mediaUrl = ''; // Clear preview on failure
                this.newBlockUploading = false;
                this.toastr.error(this.uploadErrorMessage(err));
                input.value = '';
            }
        });
    }

    /** Called when user picks a file while editing an existing block */
    onEditBlockFileChange(event: Event, b: LandingBlock) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file || !b.__draft) return;
        if (file.size > this.MAX_MEDIA_BYTES) {
            this.toastr.error(`حجم الملف (${(file.size / 1024 / 1024).toFixed(1)} MB) يتجاوز الحد المسموح به وهو ${this.MAX_MEDIA_MB} ميغابايت`);
            input.value = '';
            return;
        }
        // Show instant local preview for images before the upload finishes
        if (file.type.startsWith('image/')) {
            b.__draft.mediaUrl = URL.createObjectURL(file);
        }
        this.editUploading[b.id] = true;
        const editBlockUpload$ = b.blockType === LandingBlockType.File
            ? this.formsService.uploadLandingFile(file)
            : this.formsService.uploadLandingMedia(file);
        editBlockUpload$.subscribe({
            next: (url) => {
                b.__draft!.mediaUrl = url; // Replace blob URL with permanent server URL
                this.editUploading[b.id] = false;
                this.toastr.success('تم رفع الملف');
            },
            error: (err) => {
                b.__draft!.mediaUrl = ''; // Clear preview on failure
                this.editUploading[b.id] = false;
                this.toastr.error(this.uploadErrorMessage(err));
                input.value = '';
            }
        });
    }

    /** Reset upload mode and fields when block type changes */
    onNewBlockTypeChange(t: number) {
        this.newBlock.blockType        = t as LandingBlockType;
        this.newBlock.content          = '';
        this.newBlock.secondaryContent = '';
        this.newBlock.mediaUrl         = '';
        this.newBlock.alignment        = '';
        this.newBlock.level            = null;
        this.newBlock.height           = null;
        this.newBlock.targetDate       = '';
        this.newBlock.items            = +t === LandingBlockType.Hero ? [{ title: '', url: '' }] : [];
        this.newBlockUploadMode        = false;
        // Reset RTE editor if switching to/from rich text type
        this.lbEditorInited = false;
        setTimeout(() => {
            if (this.lbNewEditorRef?.nativeElement) {
                this.lbNewEditorRef.nativeElement.innerHTML = '';
            }
        });
    }

    // ── Clone ─────────────────────────────────────────────────
    cloningForm = false;
    cloneForm() {
        if (!this.details) return;
        if (!confirm(`هل تريد إنشاء نسخة جديدة من الاستمارة "${this.details.title}"؟`)) return;
        this.cloningForm = true;
        this.spinner.show();
        this.formsService.cloneForm({ formId: this.formId }).subscribe({
            next: (res) => {
                this.spinner.hide();
                this.cloningForm = false;
                this.toastr.success('تم إنشاء نسخة جديدة من الاستمارة');
                if (res?.data?.id) {
                    this.router.navigate(['/form/dashboard', res.data.id]);
                }
            },
            error: (err) => {
                this.spinner.hide();
                this.cloningForm = false;
                this.toastr.error(err?.error?.message || 'فشل الاستنساخ');
            },
        });
    }

    // ──────────────────────────────────────────────────────────
    // Pixels (Tracking Pixels)
    // ──────────────────────────────────────────────────────────
    loadPixels() {
        this.pixelsLoading = true;
        this.pixelService.getFormPixels(this.formId).subscribe({
            next: (res) => {
                this.pixelsLoading = false;
                this.pixels = res.pixels || [];
            },
            error: (err) => {
                this.pixelsLoading = false;
                this.toastr.error('تعذر تحميل البيكسلات');
            }
        });
    }

    createPixel() {
        if (!this.newPixel.pixelType?.trim() || !this.newPixel.pixelCode?.trim()) {
            this.toastr.warning('نوع البيكسل والكود مطلوبان');
            return;
        }

        this.pixelsSubmitting = true;
        this.pixelService.createPixel(this.formId, this.newPixel).subscribe({
            next: (res) => {
                this.pixelsSubmitting = false;
                this.toastr.success('✅ تم إضافة البيكسل بنجاح');
                this.newPixel = { pixelType: 'Facebook', displayName: '', pixelCode: '', isActive: true, notes: '' };
                this.loadPixels();
            },
            error: (err) => {
                this.pixelsSubmitting = false;
                this.toastr.error(err?.error?.message || 'فشل إضافة البيكسل');
            }
        });
    }

    startEditPixel(pixel: AttachedPixel) {
        this.pixelsEditingId = pixel.id;
        this.editPixel = {
            pixelType: pixel.pixelType,
            displayName: pixel.displayName,
            pixelCode: pixel.pixelCode,
            isActive: pixel.isActive,
            notes: pixel.notes
        };
    }

    cancelEditPixel() {
        this.pixelsEditingId = null;
        this.editPixel = {};
    }

    updatePixel(pixelId: number) {
        if (!this.editPixel.pixelCode?.trim()) {
            this.toastr.warning('كود البيكسل مطلوب');
            return;
        }

        this.pixelsSubmitting = true;
        this.pixelService.updatePixel(this.formId, pixelId, this.editPixel).subscribe({
            next: () => {
                this.pixelsSubmitting = false;
                this.toastr.success('✅ تم تحديث البيكسل');
                this.pixelsEditingId = null;
                this.editPixel = {};
                this.loadPixels();
            },
            error: (err) => {
                this.pixelsSubmitting = false;
                this.toastr.error(err?.error?.message || 'فشل تحديث البيكسل');
            }
        });
    }

    deletePixel(pixelId: number) {
        if (!confirm('هل تريد حذف هذا البيكسل؟')) return;

        this.pixelService.deletePixel(this.formId, pixelId).subscribe({
            next: () => {
                this.toastr.success('✅ تم حذف البيكسل');
                this.loadPixels();
            },
            error: (err) => {
                this.toastr.error(err?.error?.message || 'فشل حذف البيكسل');
            }
        });
    }

    togglePixel(pixelId: number) {
        this.pixelService.togglePixel(this.formId, pixelId).subscribe({
            next: () => {
                this.toastr.success('✅ تم تحديث حالة البيكسل');
                this.loadPixels();
            },
            error: (err) => {
                this.toastr.error('فشل تحديث حالة البيكسل');
            }
        });
    }

    copyPixelCode(text: string) {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => {
                this.toastr.success('✅ تم نسخ الكود');
            });
        }
    }

    getPixelTypeLabel(type: string): string {
        return this.pixelTypes.find(p => p.value === type)?.label || type;
    }
}
