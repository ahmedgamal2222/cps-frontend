import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { switchMap, takeUntil, tap, catchError, distinctUntilChanged, map } from 'rxjs/operators';
import { ProgramsService } from '../../services/programs.service';
import { StudentNotificationResponse } from '../../models/program/programs';
import { InnerPageBannerComponent } from "../../common/inner-page-banner/inner-page-banner.component";
import { NgFor, NgIf } from '@angular/common';

@Component({
    selector: 'app-students-chat-notifications',
    standalone: true,
    imports: [InnerPageBannerComponent, NgFor, NgIf],
    templateUrl: './students-chat-notifications.component.html',
    styleUrl: './students-chat-notifications.component.scss',
})
export class StudentsChatNotificationsComponent implements OnInit, OnDestroy {

    programId!: number;
    students: StudentNotificationResponse[] = [];
    loading = false;
    error: string | null = null;

    private destroy$ = new Subject<void>();

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private programService: ProgramsService
    ) {}

    ngOnInit(): void {

        this.route.paramMap.pipe(
            map(params => Number(params.get('id'))),
            distinctUntilChanged(),

            tap(() => {
                this.loading = true;
                this.error = null;
            }),

            switchMap((id) => {
                this.programId = id;

                if (!id) return of([]);

                return this.programService.getStudentsNotifications(id).pipe(
                    catchError(() => {
                        this.error = 'حدث خطأ أثناء تحميل البيانات';
                        return of([]);
                    })
                );
            }),

            takeUntil(this.destroy$)

        ).subscribe((response) => {
            this.students = response || [];
            this.loading = false;
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openChat(studentId: string, contentId: number): void {
        this.router.navigate(['/content-details', contentId, studentId, this.programId]);
    }

    refreshNotifications(): void {
        this.loadOnce();
    }

    // تحميل مرة واحدة بدون إعادة subscribe
    private loadOnce(): void {
        if (!this.programId) return;

        this.loading = true;

        this.programService.getStudentsNotifications(this.programId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res) => {
                    this.students = res || [];
                    this.loading = false;
                },
                error: () => {
                    this.loading = false;
                    this.error = 'فشل التحديث';
                }
            });
    }

    goBack(): void {
        this.router.navigate(['/program/dashboard', this.programId]);
    }

    getTotalContentCount(student: StudentNotificationResponse): number {
        return student.contents?.length || 0;
    }

    getContentMessagesCount(messagesCount?: number): number {
        return messagesCount ?? 0;
    }
}