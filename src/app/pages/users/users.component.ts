import { Component, TemplateRef, ViewChild } from '@angular/core';
import {
    CreateCoachCommand,
    GenderType,
    UpdateUserForAdminResponse,
    UserResponse,
} from '../../models/auth/auth';
import {
    FormBuilder,
    FormGroup,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms';
import { AuthService } from '../../services/authr/auth.service';
import { CommonModule } from '@angular/common';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { Router } from '@angular/router';
import { ProgramsService } from '../../services/programs.service';
import {
    CoachingProgramStatus,
    CourseStats,
    MentorApprovalRequest,
    MentorApprovalRequestStatus,
    PlatformStats,ProgramCertificateInfo,
} from '../../models/program/programs';
import { forkJoin } from 'rxjs';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { RouterModule } from '@angular/router';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { FormsModule } from '@angular/forms';
import { CouponDto, CouponService, CreateCouponCommand } from '../../services/coupon.service';
import {
    ActivateSubscriptionRequest,
    AdminSubscriptionDto,
    AdminSubscriptionService,
} from '../../services/admin-subscription.service';
type TabName = 'users' | 'trainers' | 'statistics' | 'courses' | 'mentorRequests' | 'certificates' | 'subscriptions' | 'coupons';
@Component({
    standalone: true,
    selector: 'app-users',
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        NgxSpinnerModule,
        RouterModule,
        InnerPageBannerComponent,
    ],
    templateUrl: './users.component.html',
    styleUrl: './users.component.scss',
    
})

export class UsersComponent {
    users: UserResponse[] = [];
    createCoachForm!: FormGroup;
    @ViewChild('createCoachModal') createCoachModalRef!: TemplateRef<any>;
    modalInstance!: NgbModalRef;

    editingUserId!: string;
    editUserForm!: FormGroup;
    @ViewChild('editUserModal') userModalRef!: TemplateRef<any>;

    genderOptions = [
        { value: GenderType.Unknown, label: 'غير محدد' },
        { value: GenderType.Female, label: 'أنثى' },
        { value: GenderType.Male, label: 'ذكر' },
    ];

    // Tab management
    readonly Tabs = {
        Users: 'users',
        Trainers: 'trainers',
        Statistics: 'statistics',
        Courses: 'courses',
        MentorRequests: 'mentorRequests',
        Certificates: 'certificates',
        Subscriptions: 'subscriptions',
        Coupons: 'coupons',
    } as const;
    activeTab: TabName = this.Tabs.Users;
    isLoadingUsers = false;
    isCreatingCoach = false;
    isConfirmingEmail: { [userId: string]: boolean } = {};
    isChangingRole: { [userId: string]: boolean } = {};

    RoleName = { Admin: 'Admin', Coach: 'Coach', Member: 'Member', Mentor: 'Mentor' };

    // Modal state
    isModalOpen = false;
    showEditPassword = false;
    showCreatePassword = false;

    // Error handling
    errorMessage = '';
    successMessage = '';

    // Search
    searchQuery: string = '';

    // Pagination
    currentPage = 1;
    pageSize = 100;
    totalUsers = 0;
// Certificate management properties
certificatePrograms: any[] = [];
isLoadingCertificates = false;
certificateSearchQuery = '';
certificateCurrentPage = 1;
certificatePageSize = 10;
isApprovingCertificate: { [programId: number]: boolean } = {};
isRejectingCertificate: { [programId: number]: boolean } = {};

// Upload modal properties
@ViewChild('uploadCertificateModal') uploadCertificateModalRef!: TemplateRef<any>;
selectedProgramForUpload: any = null;
selectedFileForUpload: File | null = null;
isUploadingCertificate = false;
uploadErrorMessage = '';

    // Admin manual subscriptions
    adminSubscriptions: AdminSubscriptionDto[] = [];
    isLoadingAdminSubscriptions = false;
    manualSubscriptionForm: ActivateSubscriptionRequest = {
        userId: '',
        programId: null,
        durationDays: 30,
        notes: '',
    };
    subscriptionScope: 'user' | 'program' = 'user';
    coachExpiryInputs: Record<string, string> = {};

    // Admin coupons / free codes
    adminCoupons: CouponDto[] = [];
    isLoadingAdminCoupons = false;
    couponForm: CreateCouponCommand = {
        code: '',
        type: 0,
        discountPercentage: 100,
        coachingProgramId: undefined,
        expiresAt: undefined,
        maxUsages: undefined,
    };
    couponSearchQuery: string = '';
    couponFilterStatus: 'all' | 'active' | 'inactive' | 'expired' = 'all';
    activeCoachDatePicker: string | null = null;

    // Delete/Impersonate states
    isDeletingUser: { [userId: string]: boolean } = {};
    isImpersonating: { [userId: string]: boolean } = {};
    @ViewChild('activateCoachSubModal') activateCoachSubModalRef!: TemplateRef<any>;
    private activateModalInstance!: NgbModalRef;
    showActivating = false;

    // Statistics data
    platformStats: PlatformStats | null = null;
    mentorApprovalRequests: MentorApprovalRequest[] = [];
    isLoadingMentorRequests = false;
    isApprovingMentorRequest: { [requestId: number]: boolean } = {};
    isRejectingMentorRequest: { [requestId: number]: boolean } = {};
    MentorApprovalRequestStatus = MentorApprovalRequestStatus;

    coursesStats: CourseStats[] | null = null;
    CoachingProgramStatus = CoachingProgramStatus; // this makes the enum available in HTML

    constructor(
        private fb: FormBuilder,
        private authService: AuthService,
        private modalService: NgbModal,
        private router: Router,
        private programService: ProgramsService,
        private spinner: NgxSpinnerService,
        private toastr: ToastrService,
        private couponService: CouponService,
        private adminSubscriptionService: AdminSubscriptionService
    ) {
        this.initializeForm();
    }

    ngOnInit(): void {
        this.loadUsers();
    }

    loadPrograms() {
        return this.programService.getProgramsForAdmin();
    }

    loadStatistics() {
        return this.programService.getStatistics();
    }

    private initializeForm(): void {
        this.createCoachForm = this.fb.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(6)]],
            arName: ['', [Validators.required, Validators.minLength(2)]],
            title: ['', [Validators.required, Validators.minLength(2)]],
            isAiEnabled: [false],
        });

        this.editUserForm = this.fb.group({
            name: ['', Validators.required],
            email: ['', [Validators.email, Validators.required]],
            title: ['', [Validators.required]],
            newPassword: ['', [Validators.minLength(6)]],
            isAiEnabled: [false],
            gender: [GenderType.Unknown],
        });
    }

    openEditUserModal(user: UserResponse) {
        this.editingUserId = user.id;
        this.showEditPassword = false;
        this.editUserForm.patchValue({
            name: user.arName,
            email: user.email,
            title: user.title,
            newPassword: '',
            isAiEnabled: user.isAiEnabled,
            gender: user.gender ?? GenderType.Unknown,
        });
        this.modalService.open(this.userModalRef, { centered: true });
    }

get filteredCertificatePrograms(): any[] {
  const q = this.certificateSearchQuery.trim().toLowerCase();
  if (!q) return this.certificatePrograms;
  return this.certificatePrograms.filter(p => p.title.toLowerCase().includes(q));
}

get paginatedCertificatePrograms(): any[] {
  const start = (this.certificateCurrentPage - 1) * this.certificatePageSize;
  return this.filteredCertificatePrograms.slice(start, start + this.certificatePageSize);
}

get totalCertificatePages(): number {
  return Math.ceil(this.filteredCertificatePrograms.length / this.certificatePageSize);
}

changeCertificatePage(page: number): void {
  if (page >= 1 && page <= this.totalCertificatePages) {
    this.certificateCurrentPage = page;
  }
}

onCertificateSearchChange(): void {
  this.certificateCurrentPage = 1;
}

loadCertificates(): void {
  this.isLoadingCertificates = true;
  this.programService.getProgramsWithCertificateStatus().subscribe({
    next: (data: any[]) => {
      this.certificatePrograms = data;
      this.isLoadingCertificates = false;
    },
    error: (err) => {
      console.error(err);
      this.toastr.error('فشل تحميل بيانات الشهادات');
      this.isLoadingCertificates = false;
    }
  });
}

approveCertificate(programId: number): void {
  if (!confirm('هل تريد الموافقة على قالب الشهادة؟ سيصبح معتمداً ويستخدم للطلاب.')) return;
  this.isApprovingCertificate[programId] = true;
  this.programService.approveCertificateTemplate(programId).subscribe({
    next: () => {
      this.toastr.success('تم اعتماد القالب');
      this.loadCertificates();
      this.isApprovingCertificate[programId] = false;
    },
    error: (err) => {
      this.toastr.error(err.error?.message || 'فشل الاعتماد');
      this.isApprovingCertificate[programId] = false;
    }
  });
}

rejectCertificate(programId: number): void {
  const reason = prompt('سبب الرفض (اختياري):');
  if (!confirm('هل تريد رفض قالب الشهادة؟')) return;
  this.isRejectingCertificate[programId] = true;
  this.programService.rejectCertificateTemplate(programId, reason || '').subscribe({
    next: () => {
      this.toastr.success('تم رفض القالب');
      this.loadCertificates();
      this.isRejectingCertificate[programId] = false;
    },
    error: (err) => {
      this.toastr.error(err.error?.message || 'فشل الرفض');
      this.isRejectingCertificate[programId] = false;
    }
  });
}

openUploadCertificateModal(program: any): void {
  this.selectedProgramForUpload = program;
  this.selectedFileForUpload = null;
  this.uploadErrorMessage = '';
  this.modalService.open(this.uploadCertificateModalRef, { centered: true, size: 'md' });
}

onUploadFileSelected(event: any): void {
  const file = event.target.files[0];
  if (!file) return;
  // basic validation
  const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    this.uploadErrorMessage = 'نوع الملف غير مسموح. يرجى رفع JPG, PNG, أو WebP.';
    this.selectedFileForUpload = null;
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    this.uploadErrorMessage = 'حجم الملف يتجاوز 5 ميجابايت.';
    this.selectedFileForUpload = null;
    return;
  }
  this.selectedFileForUpload = file;
  this.uploadErrorMessage = '';
}

uploadCertificate(): void {
  if (!this.selectedFileForUpload || !this.selectedProgramForUpload) return;
  this.isUploadingCertificate = true;
  this.programService.uploadCertificateTemplate(this.selectedProgramForUpload.id, this.selectedFileForUpload).subscribe({
    next: () => {
      this.toastr.success(`تم رفع واعتماد قالب الشهادة للبرنامج ${this.selectedProgramForUpload.title}`);
      this.modalService.dismissAll();
      this.loadCertificates();
      this.isUploadingCertificate = false;
    },
    error: (err: { error: { message: any; }; }) => {
      this.toastr.error(err.error?.message || 'فشل رفع القالب');
      this.isUploadingCertificate = false;
    }
  });
}

    loadAdminSubscriptions(): void {
        this.isLoadingAdminSubscriptions = true;
        this.adminSubscriptionService.list({ page: 1, pageSize: 200 }).subscribe({
            next: (res) => {
                this.adminSubscriptions = res?.items ?? [];
                this.isLoadingAdminSubscriptions = false;
            },
            error: (err) => {
                this.isLoadingAdminSubscriptions = false;
                this.toastr.error(err?.error?.message || 'فشل تحميل الاشتراكات');
            },
        });
    }

    activateManualSubscription(): void {
        if (!this.manualSubscriptionForm.userId || !this.manualSubscriptionForm.programId) {
            this.toastr.warning('اختر المستخدم والبرنامج أولاً');
            return;
        }

        this.adminSubscriptionService.create(this.manualSubscriptionForm).subscribe({
            next: () => {
                this.toastr.success('تم تفعيل الاشتراك يدوياً');
                this.manualSubscriptionForm = { userId: '', programId: 0, durationDays: 30, notes: '' };
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل تفعيل الاشتراك'),
        });
    }

    renewSubscription30Days(subscription: AdminSubscriptionDto): void {
        this.adminSubscriptionService.update(subscription.id, { durationDays: 30, reactivate: true }).subscribe({
            next: () => {
                this.toastr.success('تم تجديد الاشتراك 30 يوم');
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل تجديد الاشتراك'),
        });
    }

    cancelSubscription(subscription: AdminSubscriptionDto): void {
        if (!confirm('هل تريد إلغاء هذا الاشتراك؟')) return;
        this.adminSubscriptionService.cancel(subscription.id).subscribe({
            next: () => {
                this.toastr.success('تم إلغاء الاشتراك');
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل إلغاء الاشتراك'),
        });
    }

    deleteSubscription(subscription: AdminSubscriptionDto): void {
        if (!confirm('هل تريد حذف الاشتراك نهائياً؟')) return;
        this.adminSubscriptionService.delete(subscription.id).subscribe({
            next: () => {
                this.toastr.success('تم حذف الاشتراك');
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل حذف الاشتراك'),
        });
    }

    loadAdminCoupons(): void {
        this.isLoadingAdminCoupons = true;
        this.couponService.getCoupons().subscribe({
            next: (rows) => {
                this.adminCoupons = rows;
                this.isLoadingAdminCoupons = false;
            },
            error: (err) => {
                this.isLoadingAdminCoupons = false;
                this.toastr.error(err?.error?.message || 'فشل تحميل الكوبونات');
            },
        });
    }

    createAdminCoupon(): void {
        const payload: CreateCouponCommand = {
            ...this.couponForm,
            code: (this.couponForm.code || '').trim(),
            type: +this.couponForm.type,
            discountPercentage: +this.couponForm.type === 0 ? 100 : Math.max(1, Math.min(100, +this.couponForm.discountPercentage || 1)),
            coachingProgramId: this.couponForm.coachingProgramId ? +this.couponForm.coachingProgramId : undefined,
            maxUsages: this.couponForm.maxUsages ? +this.couponForm.maxUsages : undefined,
        };

        this.couponService.createCoupon(payload).subscribe({
            next: () => {
                this.toastr.success('تم إنشاء الكوبون');
                this.couponForm = { code: '', type: 0, discountPercentage: 100 } as CreateCouponCommand;
                this.loadAdminCoupons();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل إنشاء الكوبون'),
        });
    }

    toggleAdminCoupon(coupon: CouponDto): void {
        this.couponService.toggleCoupon(coupon.id).subscribe({
            next: () => {
                this.toastr.success('تم تحديث حالة الكوبون');
                this.loadAdminCoupons();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل تحديث الكوبون'),
        });
    }

    deleteAdminCoupon(coupon: CouponDto): void {
        if (!confirm(`هل تريد حذف الكوبون ${coupon.code}؟`)) return;
        this.couponService.deleteCoupon(coupon.id).subscribe({
            next: () => {
                this.toastr.success('تم حذف الكوبون');
                this.loadAdminCoupons();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل حذف الكوبون'),
        });
    }
    submitEditUser(modal: any) {
        if (this.editUserForm.valid && this.editingUserId !== null) {
            const formValue = this.editUserForm.value;

            // validate email duplication
            const existingUser = this.users.find(
                (user) =>
                    user.email === formValue.email &&
                    user.id !== this.editingUserId
            );
            if (existingUser) {
                this.toastr.error('لا يجب تكرار ترتيب البريد الالكترونى');
                return;
            }

            const newPassword = formValue.newPassword?.trim() || null;

            this.authService
                .UpdateUserForAdmin(
                    this.editingUserId,
                    formValue.title,
                    formValue.email,
                    formValue.name,
                    formValue.isAiEnabled ?? false,
                    formValue.gender ?? GenderType.Unknown
                )
                .subscribe({
                    next: (response: UpdateUserForAdminResponse | undefined) => {
                        if (response) {
                            const userIndex = this.users.findIndex(
                                (user) => user.id === this.editingUserId
                            );
                            if (userIndex !== -1) {
                                this.users[userIndex].arName = response.arName;
                                this.users[userIndex].email = response.email;
                                if (response.gender !== undefined) {
                                    this.users[userIndex].gender = response.gender;
                                }
                            }

                            // إذا أدخل الأدمن كلمة مرور جديدة، أرسلها عبر endpoint منفصل
                            if (newPassword) {
                                this.authService
                                    .adminResetPassword(this.editingUserId, newPassword)
                                    .subscribe({
                                        next: () => {
                                            this.toastr.success('تم تعديل المستخدم وإعادة تعيين كلمة المرور بنجاح');
                                            modal.close();
                                        },
                                        error: (err) => {
                                            console.error(err);
                                            this.toastr.warning('تم تعديل البيانات لكن فشل تغيير كلمة المرور');
                                            modal.close();
                                        },
                                    });
                            } else {
                                this.toastr.success('تم تعديل المستخدم بنجاح');
                                modal.close();
                            }
                        }
                    },
                    error: (err) => {
                        console.error(err);
                        this.toastr.error('فشل في تعديل المستخدم');
                    },
                });
        }
    }

    // Confirm user email
    confirmUserEmail(user: UserResponse): void {
        if (user.isEmailConfirmed) {
            this.toastr.info('البريد الإلكتروني مفعّل بالفعل');
            return;
        }

        const confirmMessage = `هل أنت متأكد من تفعيل البريد الإلكتروني للمستخدم ${
            user.arName || user.userName
        }؟`;

        if (!confirm(confirmMessage)) {
            return;
        }

        this.isConfirmingEmail[user.id] = true;
        this.clearMessages();

        this.authService.confirmUserEmail(user.id).subscribe({
            next: (response) => {
                // Update the user's email confirmation status in the local array
                const userIndex = this.users.findIndex((u) => u.id === user.id);
                if (userIndex !== -1) {
                    this.users[userIndex].isEmailConfirmed = true;
                }

                this.toastr.success(
                    `تم تفعيل البريد الإلكتروني للمستخدم ${
                        user.arName || user.userName
                    } بنجاح`
                );
                this.isConfirmingEmail[user.id] = false;
            },
            error: (error) => {
                console.error('Error confirming email:', error);
                this.toastr.error('حدث خطأ أثناء تفعيل البريد الإلكتروني');
                this.isConfirmingEmail[user.id] = false;
            },
        });
    }

    // Tab management methods

setActiveTab(tab: TabName): void {
    console.log('setActiveTab called with:', tab, 'Tabs.Certificates:', this.Tabs.Certificates);
    this.activeTab = tab;
    this.clearMessages();

    if (tab === this.Tabs.Statistics || tab === this.Tabs.Trainers || tab === this.Tabs.Courses) {
        this.handleLoadingProgramWithStates(tab);
    }

    if (tab === this.Tabs.MentorRequests) {
        this.loadMentorApprovalRequests();
    }

    if (tab === this.Tabs.Certificates) {
        this.loadCertificates();
    }

    if (tab === this.Tabs.Subscriptions) {
        this.handleLoadingProgramWithStates(tab);
        this.loadAdminSubscriptions();
    }

    if (tab === this.Tabs.Coupons) {
        this.handleLoadingProgramWithStates(tab);
        this.loadAdminCoupons();
    }
}

    loadMentorApprovalRequests(): void {
        this.isLoadingMentorRequests = true;
        this.programService.getMentorApprovalRequests().subscribe({
            next: (response: MentorApprovalRequest[] | undefined) => {
                console.log('MentorApprovalRequests:', response);
                this.mentorApprovalRequests = response ?? [];
                this.isLoadingMentorRequests = false;
            },
            error: () => {
                this.isLoadingMentorRequests = false;
                this.toastr.error('فشل في تحميل طلبات إضافة المدربين');
            },
        });
    }

    approveMentorRequest(request: MentorApprovalRequest): void {
        if (!confirm(`هل تريد الموافقة على إضافة ${request.mentorEmail} إلى برنامج ${request.programTitle}؟`)) {
            return;
        }

        this.isApprovingMentorRequest[request.requestId] = true;
        this.programService.approveMentorApprovalRequest(request.requestId).subscribe({
            next: () => {
                this.toastr.success('تمت الموافقة على الطلب');
                this.mentorApprovalRequests = this.mentorApprovalRequests.filter(r => r.requestId !== request.requestId);
                this.isApprovingMentorRequest[request.requestId] = false;
            },
            error: (err) => {
                this.toastr.error(err?.error?.message || 'فشل في الموافقة على الطلب');
                this.isApprovingMentorRequest[request.requestId] = false;
            },
        });
    }

    rejectMentorRequest(request: MentorApprovalRequest): void {
        const reason = prompt('سبب الرفض (اختياري):') ?? '';
        if (!confirm(`هل تريد رفض طلب إضافة ${request.mentorEmail}؟`)) {
            return;
        }

        this.isRejectingMentorRequest[request.requestId] = true;
        this.programService.rejectMentorApprovalRequest(request.requestId, reason).subscribe({
            next: () => {
                this.toastr.success('تم رفض الطلب');
                this.mentorApprovalRequests = this.mentorApprovalRequests.filter(r => r.requestId !== request.requestId);
                this.isRejectingMentorRequest[request.requestId] = false;
            },
            error: (err) => {
                this.toastr.error(err?.error?.message || 'فشل في رفض الطلب');
                this.isRejectingMentorRequest[request.requestId] = false;
            },
        });
    }

    handleLoadingProgramWithStates(tab: TabName) {
        if ((tab === this.Tabs.Statistics || tab === this.Tabs.Trainers || tab === this.Tabs.Courses || tab === this.Tabs.Subscriptions || tab === this.Tabs.Coupons) && this.platformStats == null) {
            forkJoin({
                stats: this.loadStatistics(),
                programs: this.loadPrograms(),
            }).subscribe({
                next: ({ stats, programs }) => {
                    this.platformStats = stats || null;
                    this.coursesStats = programs || [];
                },
                error: (err) => {
                    console.error('Error loading stats or programs', err);
                },
            });
        }
    }
get isCertificatesTab(): boolean {
  return this.activeTab === 'certificates';
}
    // Load users from API
    loadUsers(): void {
        this.isLoadingUsers = true;
        this.errorMessage = '';
        this.authService.getUsers().subscribe({
            next: (response: UserResponse[] | undefined) => {
                if (response) {
                    // Sort by createdAt descending (newest first)
                    this.users = response.sort((a, b) => {
                        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                        return dateB - dateA;
                    });
                    this.totalUsers = response.length;
                }
                this.isLoadingUsers = false;
            },
            error: (error) => {
                this.errorMessage = 'فشل في تحميل المستخدمين';
                this.isLoadingUsers = false;
            },
        });
    }

    editProgramStatus(
        currentStatus: CoachingProgramStatus,
        courseId: number
    ): void {
        const newStatus =
            currentStatus === CoachingProgramStatus.Active
                ? CoachingProgramStatus.InActive
                : CoachingProgramStatus.Active;

        this.programService.updateStatus(courseId, newStatus).subscribe({
            next: () => {
                const program = this.coursesStats?.find(
                    (p) => p.id === courseId
                );
                if (program) {
                    program.status = newStatus;
                }
                this.toastr.success('تم تحديث حالة البرنامج بنجاح');
            },
            error: (err) => {
                console.error('Failed to update status', err);
                this.toastr.error('فشل في تحديث حالة البرنامج');
            },
        });
    }

    isDeletingProgram: { [id: number]: boolean } = {};

    deleteProgram(course: CourseStats): void {
        const msg = course.studentsCount > 0
            ? `هل أنت متأكد من حذف البرنامج "${course.title}"؟ سيتم حذف ${course.studentsCount} طالب مسجل فيه نهائياً.`
            : `هل أنت متأكد من حذف البرنامج "${course.title}"؟`;

        if (!confirm(msg)) return;

        this.isDeletingProgram[course.id] = true;
        this.programService.deleteProgram(course.id).subscribe({
            next: () => {
                this.coursesStats = this.coursesStats?.filter(c => c.id !== course.id) || [];
                this.toastr.success(`تم حذف البرنامج "${course.title}" بنجاح`);
                this.isDeletingProgram[course.id] = false;
            },
            error: (err) => {
                console.error('Error deleting program:', err);
                this.toastr.error(err.error?.message || 'فشل في حذف البرنامج');
                this.isDeletingProgram[course.id] = false;
            },
        });
    }

    // ── اشتراكات المدربين (عرض/إجراءات داخل تبويب الاشتراكات) ───────────
    renewCoach30(userId: string): void {
        if (!userId) { this.toastr.warning('مدرب غير معروف'); return; }
        const body: ActivateSubscriptionRequest = { userId, durationDays: 30 };
        this.adminSubscriptionService.create(body).subscribe({
            next: () => {
                this.toastr.success('تم التجديد 30 يوم');
                this.loadUsers();
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل التجديد'),
        });
    }

    clearCoachExpiry(userId: string): void {
        if (!userId) { this.toastr.warning('مدرب غير معروف'); return; }
        const body: ActivateSubscriptionRequest = { userId, expiresAt: null, durationDays: null };
        this.adminSubscriptionService.create(body).subscribe({
            next: () => {
                this.toastr.success('تم تعيين الاشتراك كدائم');
                this.loadUsers();
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل التعيين'),
        });
    }

    setCoachExpiry(userId: string): void {
        if (!userId) { this.toastr.warning('مدرب غير معروف'); return; }
        const val = this.coachExpiryInputs[userId];
        if (!val) { this.toastr.warning('اختر تاريخ انتهاء'); return; }
        const body: ActivateSubscriptionRequest = { userId, expiresAt: val };
        this.adminSubscriptionService.create(body).subscribe({
            next: () => {
                this.toastr.success('تم تحديث تاريخ الانتهاء');
                this.loadUsers();
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل التحديث'),
        });
    }

    isExpired(date?: string | Date | null): boolean {
        if (!date) return false;
        const d = new Date(date);
        if (isNaN(d.getTime())) return false;
        const now = new Date();
        // قارن التاريخ بدون وقت
        const dOnly = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const nOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        return dOnly.getTime() < nOnly.getTime();
    }

    // Change user role
    changeRole(user: UserResponse, newRole: string): void {
        const roleLabels: { [key: string]: string } = {
            Admin: 'أدمن',
            Coach: 'مدرب',
            Member: 'مستخدم',
            Mentor: 'مينتور',
        };
        const roleLabel = roleLabels[newRole] || newRole;
        if (!confirm(`هل أنت متأكد من تغيير دور ${user.arName || user.userName} إلى ${roleLabel}؟`)) {
            return;
        }
        this.isChangingRole[user.id] = true;
        this.authService.changeUserRole(user.id, newRole).subscribe({
            next: (res) => {
                if (res?.isSuccess === false) {
                    this.toastr.error(res?.message || 'فشل في تغيير دور المستخدم');
                } else {
                    user.roles = [newRole];
                    this.loadUsers();
                }
                this.isChangingRole[user.id] = false;
            },
            error: (err) => {
                this.toastr.error('فشل في تغيير دور المستخدم');
                this.isChangingRole[user.id] = false;
            },
        });
    }

    getUserRoleLabel(user: UserResponse): string {
        if (!user.roles || user.roles.length === 0) return 'مستخدم';
        if (user.roles.includes('Admin')) return 'أدمن';
        if (user.roles.includes('Coach')) return 'مدرب';
        if (user.roles.includes('Mentor')) return 'مينتور';
        return 'مستخدم';
    }

    getUserRoleClass(user: UserResponse): string {
        if (!user.roles || user.roles.length === 0) return 'role-member';
        if (user.roles.includes('Admin')) return 'role-admin';
        if (user.roles.includes('Coach')) return 'role-coach';
        if (user.roles.includes('Mentor')) return 'role-mentor';
        return 'role-member';
    }

    // Open create coach modal
    openCreateCoachModal(): void {
        this.clearMessages();
        this.createCoachForm.reset();
        this.modalInstance = this.modalService.open(this.createCoachModalRef, {
            centered: true,
            backdrop: 'static',
        });
    }

    // Close create coach modal
    closeCreateCoachModal(): void {
        this.isModalOpen = false;
        this.createCoachForm.reset();
        this.clearMessages();
    }

    // Create new coach
    createCoach(): void {
        if (this.createCoachForm.invalid) {
            this.markFormGroupTouched();
            return;
        }

        this.isCreatingCoach = true;
        this.clearMessages();

        const command: CreateCoachCommand = this.createCoachForm.value;
        this.authService.createCoach(command).subscribe({
            next: (response) => {
                if (response.isSuccess) {
                    this.successMessage = 'تم إنشاء المستخدم بنجاح';
                    this.createCoachForm.reset();
                    this.loadUsers(); // Refresh users list
                    this.isModalOpen = false;
                    this.isCreatingCoach = false;
                    if (this.modalInstance) {
                        this.modalInstance.close();
                    }
                    this.toastr.success('تم إنشاء المستخدم بنجاح');
                } else {
                    this.errorMessage =
                        response.message || 'فشل في إنشاء المستخدم';
                    this.isCreatingCoach = false;
                    this.toastr.error(this.errorMessage);
                }
            },
            error: (error) => {
                this.errorMessage = 'حدث خطأ أثناء إنشاء المستخدم';
                this.isCreatingCoach = false;
                this.toastr.error(this.errorMessage);
            },
        });
    }

    // Delete user
    deleteUser(user: UserResponse): void {
        if (
            confirm(
                `هل أنت متأكد من حذف حساب المستخدم ${user.arName || user.userName}؟ سيتم حذف جميع بياناته نهائياً.`
            )
        ) {
            this.isDeletingUser[user.id] = true;
            this.authService.deleteUser(user.id).subscribe({
                next: () => {
                    this.users = this.users.filter(u => u.id !== user.id);
                    this.totalUsers = this.users.length;
                    this.toastr.success(`تم حذف حساب ${user.arName || user.userName} بنجاح`);
                    this.isDeletingUser[user.id] = false;
                },
                error: (err) => {
                    console.error('Error deleting user:', err);
                    this.toastr.error(err.error?.message || 'فشل في حذف المستخدم');
                    this.isDeletingUser[user.id] = false;
                },
            });
        }
    }

    // تفعيل اشتراك المدرب (اشتراك عام غير مرتبط ببرنامج)
    openActivateCoachSubscription(trainer: UserResponse): void {
        // جهز النموذج للقيم الافتراضية مع اختيار المدرب المطلوب
        this.manualSubscriptionForm = {
            userId: trainer.id,
            programId: null,
            durationDays: 30,
            notes: ''
        };
        this.activateModalInstance = this.modalService.open(this.activateCoachSubModalRef, {
            centered: true,
            backdrop: 'static',
        });
    }

    confirmActivateCoachSubscription(modal: NgbModalRef): void {
        if (!this.manualSubscriptionForm.userId) {
            this.toastr.warning('لا يوجد مدرب محدد');
            return;
        }
        this.showActivating = true;
        this.adminSubscriptionService.create(this.manualSubscriptionForm).subscribe({
            next: () => {
                this.showActivating = false;
                this.toastr.success('تم تفعيل اشتراك المدرب');
                modal.close();
                // حدّث قائمة الاشتراكات لعرضها في تبويب الاشتراكات إن لزم
                this.loadAdminSubscriptions();
            },
            error: (err) => {
                this.showActivating = false;
                this.toastr.error(err?.error?.message || 'فشل تفعيل الاشتراك');
            },
        });
    }

    // Impersonate user - login as this user
    impersonateUser(user: UserResponse): void {
        if (
            confirm(
                `هل تريد الدخول لحساب ${user.arName || user.userName}؟`
            )
        ) {
            this.isImpersonating[user.id] = true;
            this.authService.impersonateUser(user.id).subscribe({
                next: (response) => {
                    if (response.token) {
                        localStorage.setItem('token', response.token);
                        this.toastr.success(`تم الدخول لحساب ${user.arName || user.userName}`);
                        window.location.href = '/';
                    }
                    this.isImpersonating[user.id] = false;
                },
                error: (err) => {
                    console.error('Error impersonating user:', err);
                    this.toastr.error(err.error?.message || 'فشل في الدخول للحساب');
                    this.isImpersonating[user.id] = false;
                },
            });
        }
    }

    // Get trainers (users with Coach role)
    get trainers(): UserResponse[] {
        return this.users.filter(u => u.roles?.includes('Coach'));
    }

    // Get programs for a specific trainer
    getTrainerPrograms(trainerId: string): CourseStats[] {
        return this.coursesStats?.filter(c => c.instructor === this.users.find(u => u.id === trainerId)?.arName) || [];
    }

    // Get status label for courses
    getStatusLabel(status: CoachingProgramStatus): string {
        const labels: { [key in CoachingProgramStatus]: string } = {
            [CoachingProgramStatus.Active]: 'نشط',
            [CoachingProgramStatus.InActive]: 'غير نشط',
            [CoachingProgramStatus.Deleted]: 'محذوف',
        };

        return labels[status] || 'غير معروف';
    }

    getStatusClass(status: CoachingProgramStatus): string {
        return 'status-' + CoachingProgramStatus[status].toLocaleLowerCase();
    }

    // Form validation helpers
    isFieldInvalid(fieldName: string): boolean {
        const field = this.createCoachForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getFieldError(fieldName: string): string {
        const field = this.createCoachForm.get(fieldName);
        if (field && field.errors) {
            if (field.errors['required']) {
                return `حقل ${this.getFieldLabel(fieldName)} مطلوب`;
            }
            if (field.errors['email']) {
                return 'يرجى إدخال بريد إلكتروني صحيح';
            }
            if (field.errors['minlength']) {
                const requiredLength = field.errors['minlength'].requiredLength;
                return `يجب أن يحتوي ${this.getFieldLabel(
                    fieldName
                )} على ${requiredLength} حروف على الأقل`;
            }
        }
        return '';
    }

    private getFieldLabel(fieldName: string): string {
        const labels: { [key: string]: string } = {
            email: 'البريد الإلكتروني',
            password: 'كلمة المرور',
            arName: 'الاسم الكامل',
            title: 'رقم العضوية',
        };
        return labels[fieldName] || fieldName;
    }

    private markFormGroupTouched(): void {
        Object.keys(this.createCoachForm.controls).forEach((key) => {
            const control = this.createCoachForm.get(key);
            if (control) {
                control.markAsTouched();
            }
        });
    }
openCertificatePreview(url: string): void {
  if (url) {
    window.open(url, '_blank');
  } else {
    this.toastr.warning('لا يوجد رابط للقالب');
  }
}
    // Message handling
    private handleError(message: string): void {
        this.errorMessage = message;
        this.successMessage = '';
    }

    private clearMessages(): void {
        this.errorMessage = '';
        this.successMessage = '';
    }

    // Search filter
    get filteredUsers(): UserResponse[] {
        const q = this.searchQuery.trim().toLowerCase();
        if (!q) return this.users;
        return this.users.filter(u =>
            (u.arName?.toLowerCase().includes(q)) ||
            (u.userName?.toLowerCase().includes(q)) ||
            (u.email?.toLowerCase().includes(q)) ||
            (u.title?.toLowerCase().includes(q))
        );
    }

    onSearchChange(): void {
        this.currentPage = 1;
    }

    // Pagination helpers
    get paginatedUsers(): UserResponse[] {
        const startIndex = (this.currentPage - 1) * this.pageSize;
        return this.filteredUsers.slice(startIndex, startIndex + this.pageSize);
    }

    get totalPages(): number {
        return Math.ceil(this.filteredUsers.length / this.pageSize);
    }

    changePage(page: number): void {
        if (page >= 1 && page <= this.totalPages) {
            this.currentPage = page;
        }
    }

    // Refresh users
    refreshUsers(): void {
        this.loadUsers();
    }

    // ────── Subscription Management Methods ──────
    get activeSubscriptionsCount(): number {
        return (this.trainers || []).filter(t => t.isSubscriptionEnabled && !this.isCouponExpired(t.subscriptionExpiresAt)).length;
    }

    get expiredSubscriptionsCount(): number {
        return (this.trainers || []).filter(t => t.isSubscriptionEnabled && this.isCouponExpired(t.subscriptionExpiresAt)).length;
    }

    get disabledSubscriptionsCount(): number {
        return (this.trainers || []).filter(t => !t.isSubscriptionEnabled).length;
    }

    getDaysRemaining(expiresAt?: string | Date | null): number {
        if (!expiresAt) return 0;
        const expireDate = new Date(expiresAt);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const diffTime = expireDate.getTime() - today.getTime();
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // ────── Coupon Management Methods ──────

    get activeCouponsCount(): number {
        return (this.adminCoupons || []).filter(c => c.isActive && !this.isCouponExpired(c.expiresAt)).length;
    }

    get inactiveCouponsCount(): number {
        return this.adminCoupons.filter(c => !c.isActive).length;
    }

    get expiredCouponsCount(): number {
        return (this.adminCoupons || []).filter(c => this.isCouponExpired(c.expiresAt)).length;
    }

    isCouponExpired(expiresAt?: string | Date | null): boolean {
        if (!expiresAt) return false;
        return new Date(expiresAt) < new Date();
    }

    getFilteredCoupons(): CouponDto[] {
        let filtered = this.adminCoupons;

        // Search filter
        if (this.couponSearchQuery.trim()) {
            const q = this.couponSearchQuery.trim().toLowerCase();
            filtered = filtered.filter(c =>
                c.code.toLowerCase().includes(q) ||
                c.programTitle?.toLowerCase().includes(q)
            );
        }

        // Status filter
        if (this.couponFilterStatus === 'active') {
            filtered = filtered.filter(c => c.isActive && !this.isCouponExpired(c.expiresAt));
        } else if (this.couponFilterStatus === 'inactive') {
            filtered = filtered.filter(c => !c.isActive);
        } else if (this.couponFilterStatus === 'expired') {
            filtered = filtered.filter(c => this.isCouponExpired(c.expiresAt));
        }

        return filtered;
    }

    editAdminCoupon(coupon: CouponDto): void {
        // Placeholder for modal edit functionality
        this.toastr.info('سيتم فتح نموذج التعديل قريباً');
        // TODO: Implement modal edit
    }

    resetCouponForm(): void {
        this.couponForm = {
            code: '',
            type: 0,
            discountPercentage: 100,
            coachingProgramId: undefined,
            expiresAt: undefined,
            maxUsages: undefined,
        };
    }

    // Helper methods for subscription display
    getSubscriptionStatus(coach: any): string {
        if (!coach.isSubscriptionEnabled) {
            return 'معطل';
        }
        
        const daysRemaining = this.getDaysRemaining(coach.subscriptionExpiresAt);
        
        if (daysRemaining < 0) {
            return 'منتهي';
        } else if (daysRemaining === 0) {
            return 'ينتهي اليوم';
        } else if (daysRemaining <= 7) {
            return `ينتهي قريباً`;
        }
        
        return 'نشط';
    }

    getSubscriptionStatusClass(coach: any): string {
        if (!coach.isSubscriptionEnabled) {
            return 'status-disabled';
        }
        
        const daysRemaining = this.getDaysRemaining(coach.subscriptionExpiresAt);
        
        if (daysRemaining < 0) {
            return 'status-expired';
        } else if (daysRemaining <= 7) {
            return 'status-warning';
        }
        
        return 'status-active';
    }

    getSubscriptionStatusIcon(coach: any): string {
        if (!coach.isSubscriptionEnabled) {
            return 'bx-x-circle';
        }
        
        const daysRemaining = this.getDaysRemaining(coach.subscriptionExpiresAt);
        
        if (daysRemaining < 0) {
            return 'bx-time-5';
        } else if (daysRemaining <= 7) {
            return 'bx-alarm';
        }
        
        return 'bx-check-circle';
    }

    getSubscriptionRowClass(coach: any): string {
        if (!coach.isSubscriptionEnabled) {
            return 'row-disabled';
        }
        
        const daysRemaining = this.getDaysRemaining(coach.subscriptionExpiresAt);
        
        if (daysRemaining < 0) {
            return 'row-expired';
        } else if (daysRemaining <= 7) {
            return 'row-warning';
        }
        
        return 'row-active';
    }

    getDaysClass(coach: any): string {
        const daysRemaining = this.getDaysRemaining(coach.subscriptionExpiresAt);
        
        if (daysRemaining < 0) {
            return 'days-expired';
        } else if (daysRemaining <= 7) {
            return 'days-warning';
        }
        
        return 'days-active';
    }

    isSubscriptionEnabled(coach: any): boolean {
        return coach.isSubscriptionEnabled && !this.isCouponExpired(coach.subscriptionExpiresAt);
    }

    showDatePicker(coachId: string | null): void {
        if (coachId === null) {
            this.activeCoachDatePicker = null;
        } else {
            this.activeCoachDatePicker = coachId;
        }
    }

    cancelCoachSubscription(userId: string): void {
        if (!userId) { this.toastr.warning('مدرب غير معروف'); return; }
        if (!confirm('هل تريد إلغاء اشتراك هذا المدرب؟')) return;
        const body: ActivateSubscriptionRequest = { userId, durationDays: 0 };
        this.adminSubscriptionService.create(body).subscribe({
            next: () => {
                this.toastr.success('تم إلغاء الاشتراك');
                this.loadUsers();
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل إلغاء الاشتراك')
        });
    }

    renewCoach(userId: string, days: number): void {
        if (!userId) {
            this.toastr.warning('مدرب غير معروف');
            return;
        }
        if (!confirm(`هل تريد تجديد الاشتراك لـ ${days} يوم؟`)) return;

        const body: ActivateSubscriptionRequest = {
            userId,
            durationDays: days
        };
        this.adminSubscriptionService.create(body).subscribe({
            next: () => {
                this.toastr.success(`تم التجديد ${days} يوم`);
                this.loadUsers();
                this.loadAdminSubscriptions();
            },
            error: (err) => this.toastr.error(err?.error?.message || 'فشل التجديد')
        });
    }
}
