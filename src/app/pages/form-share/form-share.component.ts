import { Component, OnInit, OnDestroy } from '@angular/core';
import { VideoAutoPauseDirective } from '../../shared/directives/video-auto-pause.directive';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { FormsService } from '../../services/forms.service';
import { AuthService } from '../../services/authr/auth.service';
import { CoachingFormDetails, FieldResponseInput, FormField, FormFieldType, LandingBlock } from '../../models/form/forms';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';

@Component({
    selector: 'app-form-share',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule, InnerPageBannerComponent, NgxSpinnerModule, SafeUrlPipe, VideoAutoPauseDirective],
    templateUrl: './form-share.component.html',
    styleUrls: ['./form-share.component.scss'],
})
export class FormShareComponent implements OnInit, OnDestroy {
    token = '';
    form: CoachingFormDetails | null = null;
    notFound = false;
    loading = true;
    redeeming = false;
    alreadyRedeemed = false;
    success = false;
    FormFieldType = FormFieldType;

    /** Countdown timers keyed by block id */
    countdowns: Record<number, { days: number; hours: number; minutes: number; seconds: number }> = {};
    private countdownIntervals: Record<number, any> = {};

    /** Accordion open state for FAQ blocks keyed by "blockId_itemIndex" */
    faqOpen: Record<string, boolean> = {};

    /** Convert any YouTube URL to embed URL, return others as-is */
    toEmbedUrl(url: string | undefined): string {
        if (!url) return '';
        // Already an embed URL — ensure enablejsapi=1
        if (url.includes('youtube.com/embed/')) {
            return url.includes('enablejsapi') ? url : url + (url.includes('?') ? '&' : '?') + 'enablejsapi=1';
        }
        if (url.includes('player.vimeo.com')) return url;
        // youtube.com/watch?v=ID
        const ytWatch = url.match(/youtube\.com\/watch\?(?:.*&)?v=([\w-]+)/);
        if (ytWatch) return `https://www.youtube.com/embed/${ytWatch[1]}?rel=0&enablejsapi=1`;
        // youtu.be/ID
        const ytShort = url.match(/youtu\.be\/([\w-]+)/);
        if (ytShort) return `https://www.youtube.com/embed/${ytShort[1]}?rel=0&enablejsapi=1`;
        // youtube.com/shorts/ID
        const ytShorts = url.match(/youtube\.com\/shorts\/([\w-]+)/);
        if (ytShorts) return `https://www.youtube.com/embed/${ytShorts[1]}?rel=0&enablejsapi=1`;
        return url;
    }

    // ── بيانات الكوتش بعد نجاح التسليم ────────────────────────────────────
    coachName: string | null = null;
    coachEmail: string | null = null;
    coachPhone: string | null = null;

    // ── تسجيل العضوية المجانية ─────────────────────────────────────────────
    showRegisterForm = false;
    memberPassword = '';
    memberPasswordConfirm = '';
    registering = false;
    registered = false;

    // ── تأكيد واتساب ──────────────────────────────────────────────────────────
    whatsappConfirmed = false;
    showWhatsappError = false;


    /** Values entered by user: fieldId → value */
    fieldValues: Record<number, string> = {};
    fieldOptions: Record<number, string[]> = {};

    // ── Phone country picker ───────────────────────────────────────────────────
    rawPhoneNumbers: Record<number, string> = {};
    showCountryDropdown = false;
    countrySearch = '';
    selectedPhoneCountry: { name: string; flag: string; dialCode: string } | null = null;

    readonly PHONE_COUNTRIES = [
        // ─── الدول العربية أولاً ────────────────────────────────────────────
        { name: 'مصر',           flag: '🇪🇬', dialCode: '+20'  },
        { name: 'السعودية',      flag: '🇸🇦', dialCode: '+966' },
        { name: 'الإمارات',      flag: '🇦🇪', dialCode: '+971' },
        { name: 'الكويت',        flag: '🇰🇼', dialCode: '+965' },
        { name: 'قطر',           flag: '🇶🇦', dialCode: '+974' },
        { name: 'البحرين',       flag: '🇧🇭', dialCode: '+973' },
        { name: 'عُمان',         flag: '🇴🇲', dialCode: '+968' },
        { name: 'الأردن',        flag: '🇯🇴', dialCode: '+962' },
        { name: 'لبنان',         flag: '🇱🇧', dialCode: '+961' },
        { name: 'العراق',        flag: '🇮🇶', dialCode: '+964' },
        { name: 'سوريا',         flag: '🇸🇾', dialCode: '+963' },
        { name: 'فلسطين',        flag: '🇵🇸', dialCode: '+970' },
        { name: 'اليمن',         flag: '🇾🇪', dialCode: '+967' },
        { name: 'ليبيا',         flag: '🇱🇾', dialCode: '+218' },
        { name: 'تونس',          flag: '🇹🇳', dialCode: '+216' },
        { name: 'الجزائر',       flag: '🇩🇿', dialCode: '+213' },
        { name: 'المغرب',        flag: '🇲🇦', dialCode: '+212' },
        { name: 'السودان',       flag: '🇸🇩', dialCode: '+249' },
        { name: 'موريتانيا',     flag: '🇲🇷', dialCode: '+222' },
        { name: 'الصومال',       flag: '🇸🇴', dialCode: '+252' },
        { name: 'جيبوتي',        flag: '🇩🇯', dialCode: '+253' },
        { name: 'جزر القمر',     flag: '🇰🇲', dialCode: '+269' },
        // ─── بقية العالم (أبجدي) ─────────────────────────────────────────
        { name: 'أذربيجان',      flag: '🇦🇿', dialCode: '+994' },
        { name: 'أرمينيا',       flag: '🇦🇲', dialCode: '+374' },
        { name: 'أرجنتين',       flag: '🇦🇷', dialCode: '+54'  },
        { name: 'أستراليا',      flag: '🇦🇺', dialCode: '+61'  },
        { name: 'أفغانستان',     flag: '🇦🇫', dialCode: '+93'  },
        { name: 'ألبانيا',       flag: '🇦🇱', dialCode: '+355' },
        { name: 'ألمانيا',       flag: '🇩🇪', dialCode: '+49'  },
        { name: 'أنغولا',        flag: '🇦🇴', dialCode: '+244' },
        { name: 'أوروغواي',      flag: '🇺🇾', dialCode: '+598' },
        { name: 'أوزبكستان',     flag: '🇺🇿', dialCode: '+998' },
        { name: 'أوكرانيا',      flag: '🇺🇦', dialCode: '+380' },
        { name: 'إثيوبيا',       flag: '🇪🇹', dialCode: '+251' },
        { name: 'إريتريا',       flag: '🇪🇷', dialCode: '+291' },
        { name: 'إسبانيا',       flag: '🇪🇸', dialCode: '+34'  },
        { name: 'إستونيا',       flag: '🇪🇪', dialCode: '+372' },
        { name: 'إيران',         flag: '🇮🇷', dialCode: '+98'  },
        { name: 'إيطاليا',       flag: '🇮🇹', dialCode: '+39'  },
        { name: 'إندونيسيا',     flag: '🇮🇩', dialCode: '+62'  },
        { name: 'باراغواي',      flag: '🇵🇾', dialCode: '+595' },
        { name: 'باكستان',       flag: '🇵🇰', dialCode: '+92'  },
        { name: 'بلجيكا',        flag: '🇧🇪', dialCode: '+32'  },
        { name: 'بلغاريا',       flag: '🇧🇬', dialCode: '+359' },
        { name: 'بنغلاديش',      flag: '🇧🇩', dialCode: '+880' },
        { name: 'بوليفيا',       flag: '🇧🇴', dialCode: '+591' },
        { name: 'بيرو',          flag: '🇵🇪', dialCode: '+51'  },
        { name: 'بيلاروسيا',     flag: '🇧🇾', dialCode: '+375' },
        { name: 'تايلاند',       flag: '🇹🇭', dialCode: '+66'  },
        { name: 'تايوان',        flag: '🇹🇼', dialCode: '+886' },
        { name: 'تركيا',         flag: '🇹🇷', dialCode: '+90'  },
        { name: 'تشاد',          flag: '🇹🇩', dialCode: '+235' },
        { name: 'جنوب أفريقيا', flag: '🇿🇦', dialCode: '+27'  },
        { name: 'جورجيا',        flag: '🇬🇪', dialCode: '+995' },
        { name: 'رومانيا',       flag: '🇷🇴', dialCode: '+40'  },
        { name: 'روسيا',         flag: '🇷🇺', dialCode: '+7'   },
        { name: 'زامبيا',        flag: '🇿🇲', dialCode: '+260' },
        { name: 'زيمبابوي',      flag: '🇿🇼', dialCode: '+263' },
        { name: 'سريلانكا',      flag: '🇱🇰', dialCode: '+94'  },
        { name: 'سلوفاكيا',      flag: '🇸🇰', dialCode: '+421' },
        { name: 'سنغافورة',      flag: '🇸🇬', dialCode: '+65'  },
        { name: 'سويسرا',        flag: '🇨🇭', dialCode: '+41'  },
        { name: 'السويد',        flag: '🇸🇪', dialCode: '+46'  },
        { name: 'الصين',         flag: '🇨🇳', dialCode: '+86'  },
        { name: 'الفلبين',       flag: '🇵🇭', dialCode: '+63'  },
        { name: 'المكسيك',       flag: '🇲🇽', dialCode: '+52'  },
        { name: 'المملكة المتحدة',flag: '🇬🇧', dialCode: '+44' },
        { name: 'النرويج',       flag: '🇳🇴', dialCode: '+47'  },
        { name: 'النيجر',        flag: '🇳🇪', dialCode: '+227' },
        { name: 'الهند',         flag: '🇮🇳', dialCode: '+91'  },
        { name: 'الولايات المتحدة',flag: '🇺🇸', dialCode: '+1' },
        { name: 'اليابان',       flag: '🇯🇵', dialCode: '+81'  },
        { name: 'اليونان',       flag: '🇬🇷', dialCode: '+30'  },
        { name: 'كازاخستان',     flag: '🇰🇿', dialCode: '+7'   },
        { name: 'كندا',          flag: '🇨🇦', dialCode: '+1'   },
        { name: 'كوريا الجنوبية',flag: '🇰🇷', dialCode: '+82'  },
        { name: 'كولومبيا',      flag: '🇨🇴', dialCode: '+57'  },
        { name: 'كينيا',         flag: '🇰🇪', dialCode: '+254' },
        { name: 'مالاوي',        flag: '🇲🇼', dialCode: '+265' },
        { name: 'ماليزيا',       flag: '🇲🇾', dialCode: '+60'  },
        { name: 'مالي',          flag: '🇲🇱', dialCode: '+223' },
        { name: 'موزمبيق',       flag: '🇲🇿', dialCode: '+258' },
        { name: 'نيجيريا',       flag: '🇳🇬', dialCode: '+234' },
        { name: 'نيوزيلندا',     flag: '🇳🇿', dialCode: '+64'  },
        { name: 'هولندا',        flag: '🇳🇱', dialCode: '+31'  },
        { name: 'فرنسا',         flag: '🇫🇷', dialCode: '+33'  },
        { name: 'فيتنام',        flag: '🇻🇳', dialCode: '+84'  },
        { name: 'فنلندا',        flag: '🇫🇮', dialCode: '+358' },
        { name: 'قبرص',          flag: '🇨🇾', dialCode: '+357' },
        { name: 'كرواتيا',       flag: '🇭🇷', dialCode: '+385' },
        { name: 'البرازيل',      flag: '🇧🇷', dialCode: '+55'  },
        { name: 'البرتغال',      flag: '🇵🇹', dialCode: '+351' },
        { name: 'الدنمارك',      flag: '🇩🇰', dialCode: '+45'  },
        { name: 'السنغال',       flag: '🇸🇳', dialCode: '+221' },
        { name: 'الكاميرون',     flag: '🇨🇲', dialCode: '+237' },
        { name: 'الكونغو',       flag: '🇨🇩', dialCode: '+243' },
        { name: 'غانا',          flag: '🇬🇭', dialCode: '+233' },
        { name: 'غواتيمالا',     flag: '🇬🇹', dialCode: '+502' },
        { name: 'هنغاريا',       flag: '🇭🇺', dialCode: '+36'  },
        { name: 'تنزانيا',       flag: '🇹🇿', dialCode: '+255' },
        { name: 'أخرى',          flag: '🌍',  dialCode: '+'    },
    ];

    get filteredCountries() {
        const q = this.countrySearch.trim();
        if (!q) return this.PHONE_COUNTRIES;
        return this.PHONE_COUNTRIES.filter(c => c.name.includes(q) || c.dialCode.includes(q));
    }

    /** هل الحقل حقل الدولة (يُدار تلقائياً من منتقي الهاتف)؟ */
    isCountryField(f: { label?: string; fieldType: FormFieldType }): boolean {
        return f.fieldType === FormFieldType.Select && !!f.label?.includes('دول');
    }

    /** اختيار دولة من منتقي الهاتف */
    selectPhoneCountry(c: { name: string; flag: string; dialCode: string }) {
        this.selectedPhoneCountry = c;
        this.showCountryDropdown = false;
        this.countrySearch = '';
        // تحديث حقل الدولة تلقائياً
        const cf = this.form?.fields?.find(x => this.isCountryField(x));
        if (cf) this.fieldValues[cf.id] = c.name;
    }

    closeCountryDropdown() {
        this.showCountryDropdown = false;
        this.countrySearch = '';
    }

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private formsService: FormsService,
        private authService: AuthService,
        private spinner: NgxSpinnerService,
        private toastr: ToastrService
    ) {}

    ngOnInit(): void {
        this.token = this.route.snapshot.paramMap.get('token') ?? '';
        if (!this.token) {
            this.notFound = true;
            this.loading = false;
            return;
        }
        this.formsService.getByShareToken(this.token).subscribe({
            next: (data) => {
                this.form = data ?? null;
                if (!data) {
                    this.notFound = true;
                } else {
                    this.initFieldValues(data.fields ?? []);
                    this.applyTheme(data.landingPageTheme);
                    this.initCountdowns(data.landingBlocks ?? []);
                    // Track page view
                    if (data.id) {
                        this.formsService.trackLandingView(data.id).subscribe({ error: () => {} });
                    }
                }
                this.loading = false;
            },
            error: () => {
                this.notFound = true;
                this.loading = false;
            },
        });
    }

    ngOnDestroy(): void {
        Object.values(this.countdownIntervals).forEach(clearInterval);
    }

    /** Returns the typed settings object for a block (already deserialized from API) */
    parseSettings(b: LandingBlock): any {
        return b.settings ?? {};
    }

    goToAnnotationTarget(target?: string): void {
        const raw = (target ?? '').trim();
        if (!raw) return;
        const id = raw.startsWith('#') ? raw.substring(1) : raw;
        const el = document.getElementById(id);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    /** Toggle FAQ item open/close */
    toggleFaq(blockId: number, index: number): void {
        const key = `${blockId}_${index}`;
        this.faqOpen[key] = !this.faqOpen[key];
    }

    isFaqOpen(blockId: number, index: number): boolean {
        return !!this.faqOpen[`${blockId}_${index}`];
    }

    private applyTheme(themeJson?: string): void {
        if (!themeJson) return;
        try {
            const theme = JSON.parse(themeJson);
            const root = document.documentElement;
            if (theme.primaryColor) root.style.setProperty('--lp-primary', theme.primaryColor);
            if (theme.accentColor) root.style.setProperty('--lp-accent', theme.accentColor);
            if (theme.bgColor) root.style.setProperty('--lp-bg', theme.bgColor);
            if (theme.fontFamily) root.style.setProperty('--lp-font', theme.fontFamily);
        } catch {}
    }

    private initCountdowns(blocks: LandingBlock[]): void {
        blocks.filter(b => b.blockType === 12).forEach(b => {
            const s = this.parseSettings(b);
            if (!s.targetDate) return;
            const target = new Date(s.targetDate).getTime();
            const tick = () => {
                const diff = target - Date.now();
                if (diff <= 0) {
                    this.countdowns[b.id] = { days: 0, hours: 0, minutes: 0, seconds: 0 };
                    clearInterval(this.countdownIntervals[b.id]);
                    return;
                }
                const days = Math.floor(diff / 86400000);
                const hours = Math.floor((diff % 86400000) / 3600000);
                const minutes = Math.floor((diff % 3600000) / 60000);
                const seconds = Math.floor((diff % 60000) / 1000);
                this.countdowns[b.id] = { days, hours, minutes, seconds };
            };
            tick();
            this.countdownIntervals[b.id] = setInterval(tick, 1000);
        });
    }

    private initFieldValues(fields: FormField[]) {
        this.fieldValues = {};
        this.fieldOptions = {};
        this.rawPhoneNumbers = {};
        fields.forEach(f => {
            this.fieldValues[f.id] = '';
            if (f.fieldType === FormFieldType.Phone) {
                this.rawPhoneNumbers[f.id] = '';
            }
            if (f.fieldType === FormFieldType.Select && f.options) {
                this.fieldOptions[f.id] = f.options.split(',').map(o => o.trim()).filter(o => o);
            }
        });
    }

    /** البريد المستخدم في التسجيل (مستخرج من أول حقل Email في الاستمارة) */
    get submittedEmail(): string {
        const f = this.form?.fields?.find(x => x.fieldType === FormFieldType.Email && !x.label?.includes('تأكيد'));
        return f ? (this.fieldValues[f.id] ?? '') : '';
    }

    /** الاسم المستخدم في التسجيل (مستخرج من أول حقل Text في الاستمارة) */
    get submittedName(): string {
        const f = this.form?.fields?.find(x => x.fieldType === FormFieldType.Text);
        return f ? (this.fieldValues[f.id] ?? '') : '';
    }

    /** هل الحقل حقل واتساب (نعم/لا) — يُخفى ويُعيَّن "نعم" تلقائياً */
    isWhatsappField(f: { label?: string; fieldType: FormFieldType }): boolean {
        return f.fieldType === FormFieldType.Select && !!f.label?.includes('واتساب');
    }

    /** هل الحقل حقل تأكيد (هاتف أو بريد)؟ */
    isConfirmField(f: FormField): boolean {
        return !!f.label?.includes('تأكيد');
    }

    /** أوجد الحقل الأصلي المقابل لحقل التأكيد */
    getOriginalField(confirmField: FormField): FormField | undefined {
        const fields = this.form?.fields ?? [];
        const sameType = fields.filter(x => x.fieldType === confirmField.fieldType && x.id !== confirmField.id && !x.label?.includes('تأكيد'));
        return sameType[0];
    }

    /** هل قيمة تأكيد الهاتف/البريد تطابق الأصلية؟ */
    confirmMatch(confirmField: FormField): boolean | null {
        const orig = this.getOriginalField(confirmField);
        if (!orig) return null;
        if (confirmField.fieldType === FormFieldType.Phone) {
            const val     = this.rawPhoneNumbers[confirmField.id];
            const origVal = this.rawPhoneNumbers[orig.id];
            if (!val || !origVal) return null;
            return val === origVal;
        }
        const val  = this.fieldValues[confirmField.id];
        const origVal = this.fieldValues[orig.id];
        if (!val || !origVal) return null;
        return confirmField.fieldType === FormFieldType.Email
            ? val.toLowerCase() === origVal.toLowerCase()
            : val === origVal;
    }

    /** هل يوجد حقل هاتف في الاستمارة — نعرض checkbox واتساب عندها فقط */
    get formHasPhoneField(): boolean {
        return !!(this.form?.fields?.some(f => f.fieldType === FormFieldType.Phone && !this.isConfirmField(f)));
    }

    /** هل يجب إظهار checkbox الواتساب؟ */
    get shouldShowWhatsappCheckbox(): boolean {
        // إظهار الـ checkbox فقط إذا كان هناك حقل هاتف والخاصية showWhatsappCheckbox ليست false
        return this.formHasPhoneField && (this.form?.showWhatsappCheckbox !== false);
    }

    /** لأغراض الـ [disabled] على زر الإرسال */
    get noWhatsapp(): boolean { return false; }

    /** هل الحقل حقل هاتف؟ */
    isPhoneField(f: FormField): boolean {
        return f.fieldType === FormFieldType.Phone;
    }

    /** هل الحقل حقل بريد إلكتروني؟ */
    isEmailField(f: FormField): boolean {
        return f.fieldType === FormFieldType.Email;
    }

    redeem() {
        const fields = this.form?.fields ?? [];

        // تحقق من checkbox واتساب إذا كان يجب إظهاره
        if (this.shouldShowWhatsappCheckbox && !this.whatsappConfirmed) {
            this.showWhatsappError = true;
            this.toastr.warning('يرجى تأكيد أن لديك واتساب على هذا الرقم');
            return;
        }
        this.showWhatsappError = false;

        // دمج كود الدولة مع أرقام الهاتف (مع حذف الصفر البادئ إن وجد)
        const dialCode = this.selectedPhoneCountry?.dialCode ?? '';
        fields.filter(f => f.fieldType === FormFieldType.Phone).forEach(f => {
            const raw = (this.rawPhoneNumbers[f.id] ?? '').trim().replace(/^0+/, '');
            this.fieldValues[f.id] = raw ? (dialCode + raw) : '';
        });

        for (const f of fields) {
            // تجاهل حقل الدولة وحقل التأكيد وحقل واتساب (تُعبّأ تلقائياً)
            if (this.isCountryField(f)) continue;
            if (this.isConfirmField(f)) continue;
            if (this.isWhatsappField(f)) continue;
            if (f.isRequired && !this.fieldValues[f.id]?.trim()) {
                this.toastr.warning(`الحقل "${f.label}" مطلوب`);
                return;
            }
        }

        const fieldResponses: FieldResponseInput[] = fields.map(f => ({
            fieldId: f.id,
            value: this.fieldValues[f.id]?.trim() || undefined,
        }));

        const redeemPayload: any = {
            shareToken: this.token,
            fieldResponses,
        };
        this.redeeming = true;
        this.spinner.show();
        this.formsService.redeem(redeemPayload).subscribe({
            next: (res: any) => {
                this.spinner.hide();
                this.redeeming = false;
                this.success = true;
                // حفظ بيانات الكوتش من الـ response
                this.coachName  = res?.data?.coachName  ?? this.form?.coachName  ?? null;
                this.coachEmail = res?.data?.coachEmail ?? this.form?.coachEmail ?? null;
                this.coachPhone = res?.data?.coachPhone ?? this.form?.coachPhone ?? null;
            },
            error: (err) => {
                this.spinner.hide();
                this.redeeming = false;
                const msg: string = err?.error?.message ?? '';
                if (msg.includes('من قبل')) {
                    this.alreadyRedeemed = true;
                } else {
                    this.toastr.error(msg || 'تعذر الارسال');
                }
            },
        });
    }

    getInputType(fieldType: FormFieldType): string {
        switch (fieldType) {
            case FormFieldType.Email:   return 'email';
            case FormFieldType.Phone:  return 'tel';
            case FormFieldType.Number: return 'number';
            case FormFieldType.Date:   return 'date';
            default:                   return 'text';
        }
    }

    /** Strips non-digit characters (except leading +) for wa.me URLs */
    whatsappNumber(phone?: string | null): string {
        if (!phone) return '';
        return phone.replace(/[^\d+]/g, '').replace(/^\+/, '');
    }

    /** تسجيل عضوية مجانية باستخدام البريد الإلكتروني الذي أدخله المستخدم */
    registerMembership() {
        if (!this.memberPassword) {
            this.toastr.warning('أدخل كلمة السر'); return;
        }
        if (this.memberPassword.length < 6) {
            this.toastr.warning('كلمة السر يجب أن تكون 6 أحرف على الأقل'); return;
        }
        if (this.memberPassword !== this.memberPasswordConfirm) {
            this.toastr.warning('كلمتا السر غير متطابقتَين'); return;
        }
        this.registering = true;
        this.authService.register({
            arName: this.submittedName,
            email: this.submittedEmail,
            password: this.memberPassword,
            title: '',
            memberCode: '',
        }).subscribe({
            next: () => {
                this.registering = false;
                this.registered = true;
                this.showRegisterForm = false;
                this.toastr.success('تم تسجيلك كعضو! تحقق من بريدك لتأكيد الحساب.');
            },
            error: (err) => {
                this.registering = false;
                this.toastr.error(err?.error?.message || 'فشل التسجيل');
            }
        });
    }
}

