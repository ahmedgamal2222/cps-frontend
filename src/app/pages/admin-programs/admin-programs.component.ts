// ...existing code...

  
import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { ProgramCard, ProgramQuery } from '../../models/program/programs';
import { ProgramsService } from '../../services/programs.service';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { Router, RouterModule } from '@angular/router';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { currentUser } from '../../constants/apiConstants';
import { AuthService } from '../../services/authr/auth.service';
import { NgIf } from '@angular/common';
import { GetStudentsWithLevelResponse } from '../../models/content/content';

@Component({
    selector: 'app-admin-programs',
    imports: [
        InnerPageBannerComponent,
        RouterModule,
        NgxSpinnerModule,
        ReactiveFormsModule,
        FormsModule,
        NgIf,
    ],
    templateUrl: './admin-programs.component.html',
    styleUrl: './admin-programs.component.scss',
})
export class AdminProgramsComponent implements OnInit {
    query: ProgramQuery = new ProgramQuery('', 1, 15);
    programs: ProgramCard[] | null = null;
    currentUser: currentUser | null = null;
    secretKey: string = '';
    subscriptionExpired: boolean = false;
    subscribers: GetStudentsWithLevelResponse[] = [];
    subscribersProgramTitle: string = '';
    subscribersProgramId: number | null = null;
    selectedSubscriberIds: Set<string> = new Set();
    emailSubject: string = '';
    emailMessage: string = '';
    isSendingEmail: boolean = false;
    promotedStudentIds: Set<string> = new Set();
    userRolesMap: Map<string, string[]> = new Map();
    @ViewChild('ImportProgramModal') ImportProgramModalRef!: TemplateRef<any>;
    @ViewChild('SubscribersModal') SubscribersModalRef!: TemplateRef<any>;

    constructor(
        private programsService: ProgramsService,
        private ngxSpinner: NgxSpinnerService,
        private modalService: NgbModal,
        private authservice: AuthService,
        private router: Router
    ) {
        this.authservice.currentUser.subscribe((user) => {
            this.currentUser = user;
        });
    }

    get isCoach(): boolean {
        return this.currentUser?.roles.includes('Coach') ?? false;
    }

    get isAdmin(): boolean {
        return this.currentUser?.roles.includes('Admin') ?? false;
    }

    get isMentor(): boolean {
        return this.currentUser?.roles.includes('Mentor') ?? false;
    }

    get hasManageAccess(): boolean {
        return this.isCoach || this.isAdmin || this.isMentor;
    }

    get isSubscriptionLocked(): boolean {
        return this.isCoach && this.subscriptionExpired;
    }

    showSubscriptionAlert(): void {
        this.router.navigate(['/verify-subscription']);
    }

    ngOnInit(): void {
        this.getPrograms();
        this.loadUserRoles();
        if (this.currentUser?.id) {
            this.loadSubscriptionStatus();
        }
    }

    private loadUserRoles(): void {
        if (!this.currentUser?.roles.includes('Admin')) return;
        this.authservice.getUsers()?.subscribe({
            next: (users) => {
                if (users) {
                    users.forEach(u => this.userRolesMap.set(u.id, u.roles ?? []));
                }
            },
            error: () => {},
        });
    }

    isCoachOrAdmin(userId: string): boolean {
        const roles = this.userRolesMap.get(userId) ?? [];
        return roles.includes('Coach') || roles.includes('Admin');
    }

    loadSubscriptionStatus(): void {
        if (this.isAdmin) {
            this.subscriptionExpired = false;
            return;
        }
        this.authservice.getUserData(this.currentUser!.id).subscribe({
            next: (profile) => {
                console.log('User profile response:', profile);
                if (profile) {
                    const isEnabled = profile.isSubscriptionEnabled;
                    const expiresAt = profile.subscriptionExpiresAt;
                    console.log('isSubscriptionEnabled:', isEnabled, 'subscriptionExpiresAt:', expiresAt);
                    if (expiresAt) {
                        this.subscriptionExpired = new Date(expiresAt) < new Date();
                    } else {
                        // No subscription date means no active subscription
                        this.subscriptionExpired = true;
                    }
                }
            },
            error: (err) => {
                console.log('Could not load subscription status', err);
            },
        });
    }

    getPrograms() {
        this.programsService.getProgramsForCoach(this.query).subscribe({
            next: (response: ProgramCard[] | undefined) => {
                this.programs = response ?? [];
            },
            error: (error) => {
                console.log(error);
            },
        });
    }

    openModal() {
        this.modalService.open(this.ImportProgramModalRef, { centered: true });
    }
    importProgram(key: string): void {
        this.programsService.importProgram(key).subscribe({
            next: (response: ProgramCard) => {
                this.modalService.dismissAll();
                this.getPrograms();
            },
            error: (error) => {
                console.log(error);
            },
        });
    }

    copyShareLink(programId: number): void {
        const url = `${window.location.origin}/program-details/${programId}`;
        navigator.clipboard.writeText(url).then(() => {
            alert('تم نسخ رابط المشاركة!');
        }).catch(() => {
            prompt('انسخ الرابط:', url);
        });
    }

    copyProgramKey(programId: number): void {
        if (!confirm('هل تريد استنساخ هذه الحقيبة التدريبية بمحتوياتها؟\nسيتم إنشاء نسخة جديدة بحالة غير نشطة.')) {
            return;
        }
        this.ngxSpinner.show();
        this.programsService.cloneProgram(programId).subscribe({
            next: () => {
                this.ngxSpinner.hide();
                this.getPrograms();
                alert('تم استنساخ الحقيبة بنجاح!');
            },
            error: (err) => {
                this.ngxSpinner.hide();
                console.log('Clone failed', err);
                const message = err?.error?.message || 'فشل في استنساخ الحقيبة';
                alert(message);
            },
        });
    }

    confirmDeleteProgram(programId: number, programTitle: string): void {
        if (confirm(`هل أنت متأكد من حذف البرنامج "${programTitle}"؟\nلا يمكن التراجع عن هذا الإجراء.`)) {
            this.ngxSpinner.show();
            this.programsService.deleteProgram(programId).subscribe({
                next: () => {
                    this.ngxSpinner.hide();
                    this.getPrograms();
                },
                error: (err) => {
                    this.ngxSpinner.hide();
                    console.log('Could not delete program', err);
                },
            });
        }
    }

    viewSubscribers(programId: number, programTitle: string): void {
        this.ngxSpinner.show();
        this.subscribersProgramId = programId;
        this.subscribersProgramTitle = programTitle;
        this.selectedSubscriberIds.clear();
        this.emailSubject = `رسالة بخصوص الحقيبة: ${programTitle}`;
        this.emailMessage = '';
        this.programsService.getProgramStudents(programId).subscribe({
            next: (students) => {
                this.ngxSpinner.hide();
                this.subscribers = students ?? [];
                this.modalService.open(this.SubscribersModalRef, {
                    centered: true,
                    size: 'lg',
                });
            },
            error: (err) => {
                this.ngxSpinner.hide();
                console.log('Could not fetch subscribers', err);
            },
        });
    }

    get selectedSubscribersCount(): number {
        return this.selectedSubscriberIds.size;
    }

    get allSubscribersSelected(): boolean {
        return this.subscribers.length > 0 && this.selectedSubscriberIds.size === this.subscribers.length;
    }

    toggleSubscriberSelection(userId: string, checked: boolean): void {
        if (checked) {
            this.selectedSubscriberIds.add(userId);
            return;
        }
        this.selectedSubscriberIds.delete(userId);
    }

    toggleSelectAllSubscribers(checked: boolean): void {
        if (checked) {
            this.subscribers.forEach((s) => this.selectedSubscriberIds.add(s.userId));
            return;
        }
        this.selectedSubscriberIds.clear();
    }

    sendEmailToSubscribers(): void {
        if (!this.subscribersProgramId) {
            alert('تعذر تحديد البرنامج الحالي.');
            return;
        }

        const subject = this.emailSubject.trim();
        const message = this.emailMessage.trim();
        const selectedIds = Array.from(this.selectedSubscriberIds);

        if (!subject) {
            alert('يرجى إدخال عنوان الرسالة.');
            return;
        }

        if (!message) {
            alert('يرجى إدخال محتوى الرسالة.');
            return;
        }

        if (selectedIds.length === 0) {
            alert('يرجى اختيار مشترك واحد على الأقل أو تحديد الجميع.');
            return;
        }

        this.isSendingEmail = true;
        this.programsService
            .sendSubscribersEmail({
                programId: this.subscribersProgramId,
                recipientUserIds: selectedIds,
                sendToAll: this.allSubscribersSelected,
                subject,
                message,
            })
            .subscribe({
                next: (res) => {
                    this.isSendingEmail = false;
                    const sent = res?.sentCount ?? selectedIds.length;
                    const failed = res?.failedCount ?? 0;
                    alert(`تم إرسال البريد إلى ${sent} مشترك${failed > 0 ? `، وفشل ${failed}` : ''}.`);
                },
                error: (err) => {
                    this.isSendingEmail = false;
                    console.log('Sending subscribers email failed', err);
                },
            });
    }

    promoteToCoach(student: GetStudentsWithLevelResponse): void {
        if (!confirm(`هل أنت متأكد من ترقية "${student.arName}" إلى مدرب؟`)) return;

        this.ngxSpinner.show();
        this.authservice.changeUserRole(student.userId, 'Coach').subscribe({
            next: (res: any) => {
                this.ngxSpinner.hide();
                if (res?.isSuccess === false) {
                    alert(res?.message || 'فشل في ترقية الطالب.');
                    return;
                }
                this.promotedStudentIds.add(student.userId);
                alert('تمت ترقية الطالب إلى مدرب بنجاح');
            },
            error: (err) => {
                this.ngxSpinner.hide();
                alert('فشل في ترقية الطالب. حاول مرة أخرى.');
                console.error('Error promoting student:', err);
            },
        });
    }

    isStudentPromoted(studentId: string): boolean {
        return this.promotedStudentIds.has(studentId);
    }

    unsubscribeStudent(student: GetStudentsWithLevelResponse): void {
        if (!this.subscribersProgramId) {
            alert('تعذر تحديد البرنامج الحالي.');
            return;
        }
        if (!confirm(`هل أنت متأكد من إلغاء اشتراك الطالب "${student.arName}" من البرنامج؟`)) return;
        this.ngxSpinner.show();
        this.programsService.unsubscribeFromProgram(this.subscribersProgramId, student.userId).subscribe({
            next: () => {
                this.ngxSpinner.hide();
                this.subscribers = this.subscribers.filter((s: any) => s.userId !== student.userId);
                alert('تم إلغاء اشتراك الطالب بنجاح.');
            },
            error: (err: any) => {
                this.ngxSpinner.hide();
                alert('حدث خطأ أثناء إلغاء الاشتراك. حاول مرة أخرى.');
                console.error(err);
            }
        });
    }
}
