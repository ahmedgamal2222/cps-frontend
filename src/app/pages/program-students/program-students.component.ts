import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import { GetStudentsWithLevelResponse } from '../../models/content/content';
import { StudentInterventionResponse } from '../../models/content/content';
import {
    ContentPassingRequirement,
    ProgramCertificateDetails,
} from '../../models/program/programs';

import { ProgramsService } from '../../services/programs.service';
import { ContentService } from '../../services/content.service';
import { PdfGeneratorService } from '../../services/pdf-generator.service';
import { AuthService } from '../../services/authr/auth.service';

import { ToastrService } from 'ngx-toastr';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';

@Component({
    selector: 'app-program-students',
    standalone: true,
    imports: [CommonModule, FormsModule, InnerPageBannerComponent],
    templateUrl: './program-students.component.html',
    styleUrl: './program-students.component.scss',
})
export class ProgramStudentsComponent {
            trackByStudentId(index: number, student: GetStudentsWithLevelResponse): string {
                return student.userId;
            }
        // التحقق إذا كان الطالب مدربًا بناءً على وجود الدور في student.roles فقط
        isCoach(student: GetStudentsWithLevelResponse): boolean {
            return Array.isArray(student.roles) && student.roles.includes('Coach');
        }

        demoteToMember(student: GetStudentsWithLevelResponse): void {
            if (!confirm(`هل أنت متأكد من إلغاء ترقية "${student.arName}" إلى عضو؟`)) return;
            this.loading = true;
            this.authService.changeUserRole(student.userId, 'Member').subscribe({
                next: (res: any) => {
                    this.toastr.success(res?.message || 'تم إلغاء الترقية بنجاح');
                    this.loadStudents(); // إعادة تحميل الطلاب لجلب roles الجديدة
                    this.loading = false;
                },
                error: (err) => {
                    this.toastr.error('فشل في إلغاء الترقية. حاول مرة أخرى.');
                    this.loading = false;
                    console.error('Error demoting student:', err);
                },
            });
        }
    students: GetStudentsWithLevelResponse[] = [];
    filteredStudents: GetStudentsWithLevelResponse[] = [];
    loading = false;
    error: string | null = null;
    courseId!: number;

    // Search & Sort
    searchQuery = '';
    sortField: 'progress' | 'name' | '' = '';
    sortDirection: 'asc' | 'desc' = 'desc';

    ContentPassingRequirement = ContentPassingRequirement;
    // تم الاستغناء عن promotedStudentIds، المنطق يعتمد فقط على student.roles
        promoteToCoach(student: GetStudentsWithLevelResponse): void {
            if (!confirm(`هل أنت متأكد من ترقية "${student.arName}" إلى مدرب؟`)) return;
            this.loading = true;
            this.authService.changeUserRole(student.userId, 'Coach').subscribe({
                next: (res: any) => {
                    this.loading = false;
                    if (res?.isSuccess === false) {
                        this.toastr.error(res?.message || 'فشل في ترقية الطالب.');
                        return;
                    }
                    this.toastr.success(res?.message || 'تمت ترقية الطالب إلى مدرب بنجاح');
                    this.loadStudents(); // إعادة تحميل الطلاب لجلب roles الجديدة
                },
                error: (err) => {
                    this.toastr.error('فشل في ترقية الطالب. حاول مرة أخرى.');
                    this.loading = false;
                    console.error('Error promoting student:', err);
                },
            });
        }

    // Intervention filter
    interventionStudentIds: Set<string> = new Set();
    interventionMap: Map<string, StudentInterventionResponse> = new Map();
    showOnlyIntervention = false;
    interventionCount = 0;
    loadingIntervention = false;

    // Unsubscribe
    unsubscribingStudentId: string | null = null;

    // Enroll in another program modal
    enrollModalStudent: GetStudentsWithLevelResponse | null = null;
    enrollProgramId: number | null = null;
    enrollLoading = false;
    enrollError: string | null = null;

    // Member code modal
    memberCodeModalStudent: GetStudentsWithLevelResponse | null = null;
    memberCodeInput: string = '';
    memberCodeLoading = false;
    memberCodeError: string | null = null;

editingNoteForStudent: string | null = null;
tempNote: string = '';
    constructor(
        private programService: ProgramsService,
        private contentService: ContentService,
        private authService: AuthService,
        private router: Router,
        private route: ActivatedRoute,
        private toastr: ToastrService,
    ) {
        this.route.params.subscribe((params) => {
            this.courseId = +params['id'];
        });
    }

    ngOnInit(): void {
        this.loading = true;
        this.error = null;

        this.programService.getProgramStudents(this.courseId).subscribe({
            next: (students:GetStudentsWithLevelResponse[] | undefined) => {
                console.log('بيانات الطلاب القادمة من السيرفر:', students);
                this.students = students ?? [];
                this.applyFilters();
                this.loading = false;
            },
            error: () => {
                this.error = 'فشل في تحميل البيانات. حاول مرة أخرى.';
                this.loading = false;
            },
        });

        this.loadInterventionData();
    }

    loadInterventionData(): void {
        this.loadingIntervention = true;
        this.contentService.getStudentsNeedingIntervention().subscribe({
            next: (data: StudentInterventionResponse[] | undefined) => {
                const list = data ?? [];
                this.interventionStudentIds.clear();
                this.interventionMap.clear();
                list.forEach(s => {
                    this.interventionStudentIds.add(s.userId);
                    this.interventionMap.set(s.userId, s);
                });
                this.interventionCount = this.interventionStudentIds.size;
                this.loadingIntervention = false;
                if (this.showOnlyIntervention) this.applyFilters();
            },
            error: () => {
                this.loadingIntervention = false;
            },
        });
    }

    needsIntervention(studentId: string): boolean {
        return this.interventionStudentIds.has(studentId);
    }

    getInterventionInfo(studentId: string): StudentInterventionResponse | undefined {
        return this.interventionMap.get(studentId);
    }

    toggleInterventionFilter(): void {
        this.showOnlyIntervention = !this.showOnlyIntervention;
        this.applyFilters();
    }
    loadStudents(): void {
        this.loading = true;
        this.error = null;

        this.programService.getProgramStudents(this.courseId!).subscribe({
            next: (data: GetStudentsWithLevelResponse[] | undefined) => {
                if (data) {
                    this.students = data;
                }
                this.applyFilters();
                this.loading = false;
            },
            error: (error) => {
                this.error = 'فشل في تحميل الطلاب. حاول مرة أخرى.';
                this.loading = false;
                console.error('خطأ أثناء تحميل الطلاب:', error);
            },
        });
    }
openNoteEditor(student: GetStudentsWithLevelResponse) {
    this.editingNoteForStudent = student.userId;
    this.tempNote = student.coachNote || '';
}

saveNote(student: GetStudentsWithLevelResponse) {
    this.programService.saveCoachNote(this.courseId, student.userId, this.tempNote).subscribe({
        next: () => {
            student.coachNote = this.tempNote;
            this.editingNoteForStudent = null;
            this.toastr.success('تم حفظ الملاحظة');
        },
        error: () => this.toastr.error('حدث خطأ في حفظ الملاحظة')
    });
}

cancelNote() {
    this.editingNoteForStudent = null;
    this.tempNote = '';
}
    // Search & Sort
    applyFilters(): void {
        let result = [...this.students];

        // Intervention filter
        if (this.showOnlyIntervention) {
            result = result.filter(s => this.interventionStudentIds.has(s.userId));
        }

        // Search
        if (this.searchQuery.trim()) {
            const q = this.searchQuery.trim().toLowerCase();
            result = result.filter(s =>
                s.arName?.toLowerCase().includes(q) ||
                s.email?.toLowerCase().includes(q) ||
                s.userId?.toLowerCase().includes(q)
            );
        }

        // Sort
        if (this.sortField === 'progress') {
            result.sort((a, b) => this.sortDirection === 'asc'
                ? a.progressPercentage - b.progressPercentage
                : b.progressPercentage - a.progressPercentage
            );
        } else if (this.sortField === 'name') {
            result.sort((a, b) => this.sortDirection === 'asc'
                ? (a.arName || '').localeCompare(b.arName || '', 'ar')
                : (b.arName || '').localeCompare(a.arName || '', 'ar')
            );
        }

        this.filteredStudents = result;
    }

    onSearchChange(): void {
        this.applyFilters();
    }

    toggleSort(field: 'progress' | 'name'): void {
        if (this.sortField === field) {
            this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortField = field;
            this.sortDirection = 'desc';
        }
        this.applyFilters();
    }

    clearFilters(): void {
        this.searchQuery = '';
        this.sortField = '';
        this.sortDirection = 'desc';
        this.applyFilters();
    }
    passStudent(student: GetStudentsWithLevelResponse): void {
        if (!confirm('هل أنت متأكد أنك تريد نجاح هذا الطالب؟')) return;

        this.loading = true;
        this.contentService
            .passStudent(student.lastContent.id, student.userId)
            .subscribe({
                next: () => {
                    this.refreshStudents();
                    this.loading = false;
                },
                error: (error) => {
                    this.error = 'فشل في نجاح الطالب. حاول مرة أخرى.';
                    this.loading = false;
                    console.error('خطأ أثناء نجاح الطالب:', error);
                },
            });
    }

    // private async handleCertificateAndRefresh(
    //     student: GetStudentsWithLevelResponse
    // ): Promise<void> {
    //     try {
    //          ;
    //         this.loading = true;

    //         await this.pdfGeneratorService.fireAndForgetGenerateCertificate(
    //             this.certificateDetails.templateUrl,
    //             student.arName,
    //             this.certificateDetails.programName,
    //             new Date().toString(),
    //             student.userId,
    //             this.certificateDetails.programId,
    //             student.lastContent.id,
    //             true
    //         );
    //         this.loading = false;

    //         this.toastr.success('تم النجاح بنجاح');
    //         this.refreshStudents();
    //     } catch (e) {
    //         console.error('Error generating certificate:', e);
    //         this.toastr.error('فشل في توليد الشهادة.');
    //     } finally {
    //         this.loading = false;
    //     }
    // }

    private refreshStudents(): void {
        this.programService.getProgramStudents(this.courseId).subscribe({
            next: (data) => {
                this.students = data ?? [];
                this.applyFilters();
                this.loading = false;
            },
            error: (error) => {
                this.error = 'فشل في إعادة تحميل الطلاب.';
                this.loading = false;
            },
        });
    }

    openChat(studentId: string, contentId: number): void {
        this.router.navigate([
            '/content-details',
            contentId,
            studentId,
            this.courseId,
        ]);
    }

    shouldShowPassButton(student: GetStudentsWithLevelResponse): boolean {
        return (
            student.lastContent?.passingRequirements === ContentPassingRequirement.Manually &&
            !student.lastContent?.isPassed
        );
    }

    getPassingRequirementText(requirement: ContentPassingRequirement): string {
        switch (requirement) {
            case ContentPassingRequirement.None:
                return 'لا يوجد';
            case ContentPassingRequirement.Exam:
                return 'اختبار';
            case ContentPassingRequirement.Comment:
                return 'تعليق';
            case ContentPassingRequirement.Manually:
                return 'يدوي';
            default:
                return 'غير معروف';
        }
    }

    getPassingRequirementClass(requirement: ContentPassingRequirement): string {
        switch (requirement) {
            case ContentPassingRequirement.None:
                return 'requirement-none';
            case ContentPassingRequirement.Exam:
                return 'requirement-exam';
            case ContentPassingRequirement.Comment:
                return 'requirement-comment';
            case ContentPassingRequirement.Manually:
                return 'requirement-manual';
            default:
                return 'requirement-unknown';
        }
    }

    getProgressClass(percentage: number): string {
        if (percentage >= 80) return 'progress-excellent';
        if (percentage >= 60) return 'progress-good';
        if (percentage >= 40) return 'progress-average';
        return 'progress-low';
    }

    getProgressText(percentage: number): string {
        if (percentage >= 80) return 'ممتاز';
        if (percentage >= 60) return 'جيد';
        if (percentage >= 40) return 'متوسط';
        return 'ضعيف';
    }

    unsubscribeStudent(student: GetStudentsWithLevelResponse): void {
        if (!confirm(`هل أنت متأكد من إلغاء اشتراك "${student.arName}" من هذا البرنامج؟\nسيتم حذف جميع بياناته وتقدمه في البرنامج.`)) return;
        this.unsubscribingStudentId = student.userId;
        this.programService.unsubscribeFromProgram(this.courseId, student.userId).subscribe({
            next: (res: any) => {
                this.toastr.success(res?.message || 'تم إلغاء الاشتراك بنجاح');
                this.unsubscribingStudentId = null;
                this.students = this.students.filter(s => s.userId !== student.userId);
                this.filteredStudents = this.filteredStudents.filter(s => s.userId !== student.userId);
            },
            error: (err) => {
                this.toastr.error(err?.error?.message || 'فشل في إلغاء الاشتراك. حاول مرة أخرى.');
                this.unsubscribingStudentId = null;
            }
        });
    }

    openEnrollModal(student: GetStudentsWithLevelResponse): void {
        this.enrollModalStudent = student;
        this.enrollProgramId = null;
        this.enrollError = null;
        this.enrollLoading = false;
    }

    closeEnrollModal(): void {
        this.enrollModalStudent = null;
        this.enrollProgramId = null;
        this.enrollError = null;
    }

    openMemberCodeModal(student: GetStudentsWithLevelResponse): void {
        this.memberCodeModalStudent = student;
        this.memberCodeInput = '';
        this.memberCodeError = null;
        this.memberCodeLoading = false;
    }

    closeMemberCodeModal(): void {
        this.memberCodeModalStudent = null;
        this.memberCodeInput = '';
        this.memberCodeError = null;
    }

    submitMemberCode(): void {
        if (!this.memberCodeInput.trim() || !this.memberCodeModalStudent) {
            this.memberCodeError = 'رقم العضوية مطلوب';
            return;
        }
        this.memberCodeLoading = true;
        this.memberCodeError = null;
        this.authService.updateStudentMemberCode(this.memberCodeModalStudent.userId, this.memberCodeInput.trim()).subscribe({
            next: () => {
                this.toastr.success('تم تحديث رقم العضوية بنجاح');
                this.memberCodeModalStudent!.memberCode = this.memberCodeInput.trim();
                this.memberCodeLoading = false;
                this.closeMemberCodeModal();
            },
            error: (err) => {
                this.memberCodeError = err?.error?.message || 'فشل في تحديث رقم العضوية';
                this.memberCodeLoading = false;
            }
        });
}

    submitEnroll(): void {
        if (!this.enrollProgramId || !this.enrollModalStudent) return;
        if (this.enrollProgramId <= 0) {
            this.enrollError = 'أدخل رقم حقيبة صحيح';
            return;
        }
        this.enrollLoading = true;
        this.enrollError = null;
        this.programService.enrollStudentByCoach(this.enrollProgramId, this.enrollModalStudent.userId).subscribe({
            next: (res: any) => {
                this.toastr.success(res?.message || 'تم تسجيل الطالب في الحقيبة بنجاح');
                this.enrollLoading = false;
                this.closeEnrollModal();
            },
            error: (err) => {
                this.enrollError = err?.error?.message || 'فشل في إضافة الطالب. تحقق من رقم الحقيبة وصلاحياتك.';
                this.enrollLoading = false;
            }
        });
    }

    // ...existing code...
}
