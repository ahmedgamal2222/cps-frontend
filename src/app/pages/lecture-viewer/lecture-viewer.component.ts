import {
    AfterViewInit,
    ChangeDetectorRef,
    Component,
    ElementRef,
    NgZone,
    OnInit,
    ViewChild,
    OnDestroy,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ContentService } from '../../services/content.service';
import { CommonModule } from '@angular/common';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';
import {
    AIChatRole,
    ChatMetadata,
    ContentAIChatMessage,
    ContentDetails,
    CourseStructureResponse,
    LoadingState,
    Message,
    NextContentResponse,
    PassResponse,
    SendAIMessage,
    SendMessage,
    CourseLecture,
    CourseSection,
    AiChatResponse,       
    VideoStatusDto       
} from '../../models/content/content';

import {
    ContentPassingRequirement,
    ContentStatus,
    ContentType,
} from '../../models/program/programs';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { ProgramsService } from '../../services/programs.service';
import { ProgramCertificateDetails } from '../../models/program/programs';
import {
    forkJoin, // kept for potential future parallel loads
    Observable,
    Subject,
    finalize,
    catchError,
    of,
    firstValueFrom,
    combineLatest,
} from 'rxjs';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/authr/auth.service';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { SharedService } from '../../shared/shared.service';
import { retry, takeUntil, timeout } from 'rxjs/operators';
import { ChatService, MessageConfirmation } from '../../services/chat.service';

@Component({
    selector: 'app-lecture-viewer',
    imports: [CommonModule, FormsModule],
    templateUrl: './lecture-viewer.component.html',
    styleUrl: './lecture-viewer.component.scss',
})
export class LectureViewerComponent implements OnInit {
    // Enums for template
    ContentType = ContentType;
    ContentPassingRequirement = ContentPassingRequirement;
    AIChatRole = AIChatRole;

    // Quick replies for comment-based passing
    quickReplies: string[] = [
        'ما شاء الله، محتوى رائع ومفيد جداً! استفدت كثيراً من هذا الدرس 🌟',
        'جزاك الله خيراً يا مدرب، شرح واضح وممتاز! أبدعت في التوضيح 💪',
        'تعلمت الكثير من هذا المحتوى، شكراً لجهودكم المميزة 🙏',
        'أسلوب شرح مبسط وعملي، بارك الله فيك يا مدرب 👏',
        'محتوى قيّم ومنظم، الله يعطيك العافية على هذا المجهود الرائع ✨',
        'استمتعت بالتعلم من هذا الدرس، أتطلع للمزيد بإذن الله 🚀',
    ];

    // Content data
    currentLecture: ContentDetails | null = null;
    contentId!: number;
    programId!: number;
    currentUserId: string = '';
    passed = false;

    // Course structure and navigation
    courseStructure: CourseStructureResponse | null = null;
    allContents: CourseLecture[] = [];

    get coachDisplayName(): string {
        return this.chatMetadata?.instructorName || this.courseStructure?.coachName || 'المدرب';
    }

    get coachProfileImage(): string {
        return this.chatMetadata?.instructorProfileImage || '';
    }

    // Chat data
    messages: Message[] | null = null;
    aiMessages: ContentAIChatMessage[] = [];
    chatMetadata: ChatMetadata | null = null;
    newMessage: string = '';
    prompt: string = '';

    // Voice recording
    isRecording = false;
    recordingTime = '00:00';
    private readonly minimumVoiceSecondsForStudent = 30;
    private mediaRecorder: MediaRecorder | null = null;
    private audioChunks: Blob[] = [];
    private recordingInterval: any = null;
    private recordingStartTime = 0;

    // UI state
    isChatOpen = false;
    isMobileSidebarOpen = false;
    chatMode: 'instructor' | 'ai' = 'instructor';
    aiIsThinking: boolean = false;
    chatValidationError: string = '';
    showAttachmentMenu = false;
    /** ID of next content when AI passes student — shown as banner (no auto-navigate) */
    pendingNextContentId: number | null = null;

    // Chat loading flags
    hasLoadedInstructorChat = false;
    hasLoadedAiChat = false;
    hasTriggeredConversationalStarter = false;
    showCourseCompletion: boolean = false;

    // Loading states
    loading: LoadingState = {
        content: false,
        chat: false,
        aiChat: false,
        navigation: false,
        sendingMessage: false,
        sendingAiMessage: false,
        passingStudent: false,
        courseStructure: false,
    };

    isInitialLoading = false;
    loadingContent = false;
    error: string | null = null;

    // SignalR
    isSignalRConnected = false;
    private needsSignalRReconnect = false;

    // Content processing
    safeContentHtml: SafeHtml | null = null;
    safePdfUrl: SafeResourceUrl | null = null;
    passedStudent: boolean = false;
    alertMessage = '';

    // ViewChild references
    @ViewChild('messagesContainer') messagesContainer!: ElementRef;
    @ViewChild('aiMessagesContainer') aiMessagesContainer!: ElementRef;
    @ViewChild('chatModal') chatModal!: ElementRef;

    // YouTube IFrame API
    private youtubePlayer: any = null;
    private youtubeWatchStartTime = 0;

    // Tracks whether the current video content has been fully watched
    videoFullyWatched = false;

    // Cleanup
    private destroy$ = new Subject<void>();

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private contentService: ContentService,
        private authService: AuthService,
        private chatService: ChatService,
        private sanitizer: DomSanitizer,
        private ngZone: NgZone,
        private cdr: ChangeDetectorRef,
        private programsService: ProgramsService
    ) {
        this.authService.currentUser
            .pipe(takeUntil(this.destroy$))
            .subscribe((user) => {
                this.currentUserId = user?.id!;
            });
    }
    // Certificate
    certificateUrl: string | null = null;

ngOnInit(): void {
    combineLatest([this.route.params, this.route.queryParams])
        .pipe(takeUntil(this.destroy$))
        .subscribe(async ([params, queryParams]) => {
            this.programId = +params['programId'];
            this.passed = queryParams['passed'] === 'true';
            this.contentId = +queryParams['contentId'];
            await this.loadInitialData();
            await this.disconnectSignalR();
            await this.connectToSignalR();
        });

        // Subscribe to message confirmation events (SignalR runs outside Angular zone)
        this.chatService.messageConfirmation
            .pipe(takeUntil(this.destroy$))
            .subscribe((confirmation: MessageConfirmation) => {
                this.ngZone.run(() => {
                    this.handleMessageConfirmation(confirmation);
                });
            });
}

    private async handleMessageConfirmation(confirmation: MessageConfirmation): Promise<void> {
    // لا ننتقل إذا لم يكن هناك nextContentId حقيقي
    const nextId = confirmation.nextContentId;
    if (!nextId || nextId === 0) {
        return; // لا شيء نفعله — الشات يبقى مفتوحاً
    }

    // تحديث حالة المحتوى الحالي
    const currentContent = this.allContents.find(c => c.id === this.contentId);
    if (currentContent) {
        currentContent.isPassed = true;
        currentContent.status = ContentStatus.Finished;
    }
    this.passedStudent = true;
    this.getProgressPercentage();

    if (nextId === -1) {
        this.isChatOpen = false;
        this.checkCourseCompletion();
        this.expandAllSections();
        return;
    }

    // قفل الشات والانتقال الفوري للمرحلة التالية بدون انتظار المستخدم
    const next = this.allContents.find(c => c.id === nextId);
    if (next) next.status = ContentStatus.Progressing;
    this.isChatOpen = false;
    this.cdr.detectChanges();
    await this.navigateToContentFast(nextId);
}
    /** ينتقل للمحتوى التالي عند الضغط على زر الباتر بعد رد الذكاء */
    async goToNextContent(): Promise<void> {
        if (!this.pendingNextContentId) return;
        const targetId = this.pendingNextContentId;
        this.pendingNextContentId = null;
        this.isChatOpen = false;
        await this.navigateToContentFast(targetId);
    }

    goToCourseList(): void {
        // Navigate to course list
        this.router.navigate(['/courses']);
    }

    restartCourse(): void {
        // Reset course progress and restart
        this.showCourseCompletion = false;
        // Add logic to reset course progress if needed
        this.navigateToContent(this.allContents[0]?.id);
    }
    private async loadContent(contentId: number): Promise<void> {
        this.loading.navigation = true;

        try {
            const content = await firstValueFrom(
                this.contentService.getCurrentContent(contentId).pipe(
                    timeout(15000),
                    catchError((err) => {
                        console.error('Error loading content:', err);
                        return of(undefined);
                    })
                )
            );

            if (content) {
                this.contentId = contentId;
                this.processContentData(content);
                this.expandSectionForContent(contentId);

                // Reset chat states
                this.messages = null;
                this.aiMessages = [];
                this.chatMetadata = null;
                this.hasLoadedInstructorChat = false;
                this.hasLoadedAiChat = false;
            } else {
                // المحتوى المطلوب غير موجود (ربما تم حذفه) — ننتقل تلقائياً لنقطة الاستكمال
                console.warn(`Content ${contentId} not found (possibly deleted). Navigating to resume point.`);
                const resumeId = this.findResumeContentId();
                if (resumeId && resumeId !== contentId) {
                    await this.loadContent(resumeId);
                    return;
                }
            }
        } catch (error) {
            console.error('Error loading content:', error);
            this.error = 'حدث خطأ في تحميل المحتوى. يرجى إعادة المحاولة.';
        } finally {
            this.loading.navigation = false;
        }

        // Reconnect SignalR in background (non-blocking)
        this.reconnectSignalRBackground();
    }

    ngAfterViewInit(): void {
        if (this.chatMode === 'instructor' && this.isChatOpen) {
            this.scrollToBottom();
        } else if (this.chatMode === 'ai' && this.isChatOpen) {
            this.scrollAiToBottom();
        }
    }

    ngOnDestroy(): void {
        this.disconnectSignalR();
        this.cancelRecording();
        if (this.youtubePlayer) {
            try { this.youtubePlayer.destroy(); } catch (_) {}
            this.youtubePlayer = null;
        }
        this.destroy$.next();
        this.destroy$.complete();
    }
    private getContentObservable(): Observable<ContentDetails | undefined> {
        // passed => just course structure
        //!passed => course structure + content

        if (this.passed) {
            this.showCourseCompletion = true;
            return of(undefined);
        } else {
            if (!this.contentId) {
                // No contentId specified — will resolve from course structure (resume point)
                return of(undefined);
            } else {
                return this.contentService.getCurrentContent(this.contentId);
            }
        }
    }

    /**
     * Find the content ID to resume from based on course structure.
     * Priority:
     *   1. First content that is registered (status != null) AND not passed → the one being progressed.
     *   2. Last passed content (recovery if next content was never registered due to backend bug).
     *   3. First content overall (fresh start).
     */
    private findResumeContentId(): number | null {
        if (this.allContents.length === 0) return null;

        // 1. أول محتوى مسجّل به الطالب ولم يجتزه بعد (Progressing)
        const progressing = this.allContents.find(
            (c) => c.status != null && !c.isPassed
        );
        if (progressing) return progressing.id;

        // 2. كل المسجّل به مجتاز → ارجع لآخر مجتاز (حماية من حالة الـ backend القديم الذي لم يُسجّل التالي)
        const passedContents = this.allContents.filter((c) => c.isPassed);
        if (passedContents.length > 0) {
            return passedContents[passedContents.length - 1].id;
        }

        // 3. لا يوجد أي محتوى مسجّل — افتح الأول
        return this.allContents[0].id;
    }

    /** آخر محتوى مجتاز (للاستخدام كـ fallback عند 404) */
    private findLastPassedContentId(): number | null {
        const passedContents = this.allContents.filter((c) => c.isPassed);
        if (passedContents.length === 0) return null;
        return passedContents[passedContents.length - 1].id;
    }

    async loadInitialData(): Promise<void> {
        this.isInitialLoading = true;
        this.error = null;

        try {
            // 1. جلب هيكل الكورس
            const courseStructure = await firstValueFrom(
                this.contentService.getCourseStructure(this.programId).pipe(
                    timeout(15000),
                    retry(1),
                    catchError((err) => {
                        console.error('Error loading course structure:', err);
                        return of(undefined);
                    })
                )
            );

            if (courseStructure) {
                this.courseStructure = courseStructure;
                this.flattenCourseContents();
            }

            // إذا جاء المستخدم من صفحة امتحان وأنهى آخر محتوى (passed=true في الـ URL)
            // نعرض شاشة الاكتمال مباشرة بدون محاولة جلب محتوى إضافي
            if (this.passed) {
                this.setCourseCompletion(true);
                this.expandAllSections();
                return;
            }

            if (this.showCourseCompletion) {
                this.expandAllSections();
                return;
            }

            // 2. تحديد المحتوى المراد فتحه:
            //    أول محتوى isPassed=false هو المحتوى الذي عليه الدور.
            //    إذا كان غير مسجّل به (status=null بسبب bug قديم) → نسجّله ذاتياً ثم نفتحه.
            const firstNotPassed = this.allContents.find((c) => !c.isPassed);
            const lastPassed = this.findLastPassedContentId();

            // اختيار الـ target:
            //   - إذا URL يشير لمحتوى مسجّل وقيد التقدم → احترمه (تنقل من الشريط الجانبي)
            //   - وإلا → أول محتوى غير مجتاز
            //   - إذا الكل مجتاز → آخر مجتاز
            let targetId: number | null = null;
            const urlContent = this.contentId
                ? this.allContents.find((c) => c.id === this.contentId)
                : null;

            if (urlContent && urlContent.status != null && !urlContent.isPassed) {
                targetId = urlContent.id;
            } else if (firstNotPassed) {
                targetId = firstNotPassed.id;
            } else {
                targetId = lastPassed ?? (this.allContents[0]?.id ?? null);
            }

            if (!targetId) {
                this.isInitialLoading = false;
                return;
            }

            // محاولة جلب المحتوى
            let content = await firstValueFrom(
                this.contentService.getCurrentContent(targetId).pipe(
                    timeout(15000),
                    catchError((err) => {
                        console.warn(`getCurrentContent(${targetId}) failed:`, err?.status);
                        return of(undefined);
                    })
                )
            );

            // Recovery: 404 = الطالب غير مسجّل في هذا المحتوى رغم أن السابق مُجتاز.
            // الحل: نسجّله ذاتياً عبر POST /Content/{id} ثم نعيد المحاولة.
            if (!content && targetId) {
                console.warn(`Auto-registering student in content ${targetId}`);
                const registered = await firstValueFrom(
                    this.contentService.registerInContent(targetId).pipe(
                        timeout(15000),
                        catchError((err) => {
                            console.error(`registerInContent(${targetId}) failed:`, err?.status);
                            return of(undefined);
                        })
                    )
                );

                if (registered) {
                    // أعد المحاولة بعد التسجيل
                    content = await firstValueFrom(
                        this.contentService.getCurrentContent(targetId).pipe(
                            timeout(15000),
                            catchError((err) => {
                                console.error(`Retry getCurrentContent(${targetId}) failed:`, err?.status);
                                return of(undefined);
                            })
                        )
                    );
                }
            }

            if (content) {
                this.processContentData(content);
                this.contentId = content.id;
                this.expandSectionForContent(this.contentId);
            }

        } catch (err) {
            console.error('Critical error loading data:', err);
            this.error = 'حدث خطأ في تحميل المحتوى. يرجى إعادة المحاولة.';
        } finally {
            this.isInitialLoading = false;
        }
    }

    private async loadFirstContentFromStructure(
        courseStructure: CourseStructureResponse
    ): Promise<ContentDetails | undefined> {
        try {
            // Try to get the first content from the first section
            const firstSection = courseStructure.sections[0];
            if (firstSection && firstSection.lectures.length > 0) {
                const firstContentId = firstSection.lectures[0].id;
                return await firstValueFrom(
                    this.contentService.getCurrentContent(firstContentId).pipe(
                        timeout(15000),
                        catchError((err) => {
                            console.error(
                                'Error loading first content from structure:',
                                err
                            );
                            return of(undefined);
                        })
                    )
                );
            }
        } catch (err) {
            console.error('Error in loadFirstContentFromStructure:', err);
        }
        return undefined;
    }

    private flattenCourseContents(): void {
        this.allContents = [];
        if (this.courseStructure?.sections) {
            // Sort sections by their order/index from the database
            this.courseStructure.sections.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

            this.courseStructure.sections.forEach((section) => {
                // Sort lectures within each section by their order field from the database
                section.lectures.sort((a, b) => a.order - b.order);
                this.allContents.push(...section.lectures);
            });
        }

        console.log(this.allContents);
    }

    private expandSectionForContent(contentId: number): void {
        if (this.courseStructure?.sections) {
            this.courseStructure.sections.forEach((section) => {
                const hasContent = section.lectures.some(
                    (lecture) => lecture.id === contentId
                );
                if (hasContent) {
                    section.isExpanded = true;
                }
            });
        }
    }

    private expandAllSections(): void {
        if (this.courseStructure?.sections) {
            this.courseStructure.sections.forEach((section) => {
                section.isExpanded = true;
            });
        }
    }

    // Progress calculation methods
    getProgressPercentage(): number {
        if (!this.courseStructure) return 0;

        const total = this.getTotalLecturesCount();
        const completed = this.getCompletedLecturesCount();

        return total > 0 ? Math.round((completed / total) * 100) : 0;
    }

    getTotalLecturesCount(): number {
        return this.allContents.length;
    }

    getCompletedLecturesCount(): number {
        if (!this.courseStructure?.sections) return 0;

        return this.courseStructure.sections.reduce((total, section) => {
            return (
                total +
                section.lectures.filter((lecture) => lecture.isPassed).length
            );
        }, 0);
    }

    getSectionCompletedCount(section: CourseSection): number {
        return section.lectures.filter((lecture) => lecture.isPassed).length;
    }

    get currentSectionIndex(): number {
        if (!this.courseStructure?.sections) return -1;
        return this.courseStructure.sections.findIndex(section =>
            section.lectures.some(lecture => lecture.id === this.contentId)
        );
    }

    get visibleSections(): { section: CourseSection; type: 'previous' | 'current' | 'next' }[] {
        if (!this.courseStructure?.sections) return [];
        const idx = this.currentSectionIndex;
        if (idx === -1) return [];

        const result: { section: CourseSection; type: 'previous' | 'current' | 'next' }[] = [];

        for (let i = 0; i < idx; i++) {
            result.push({ section: this.courseStructure.sections[i], type: 'previous' });
        }
        result.push({ section: this.courseStructure.sections[idx], type: 'current' });
        if (idx < this.courseStructure.sections.length - 1) {
            result.push({ section: this.courseStructure.sections[idx + 1], type: 'next' });
        }

        return result;
    }

    get currentLessonInList(): CourseLecture | null {
        return this.allContents.find(c => c.id === this.contentId) ?? null;
    }

    get nextLesson(): CourseLecture | null {
        const idx = this.allContents.findIndex(c => c.id === this.contentId);
        if (idx === -1 || idx >= this.allContents.length - 1) return null;
        return this.allContents[idx + 1];
    }

    get currentLessonIndex(): number {
        return this.allContents.findIndex(c => c.id === this.contentId) + 1;
    }

    // Section management
    toggleSection(sectionId: number): void {
        if (!this.courseStructure?.sections) return;

        const section = this.courseStructure.sections.find(
            (s) => s.id === sectionId
        );
        if (section) {
            section.isExpanded = !section.isExpanded;
        }
    }

    // Section access: a section is accessible if at least one lecture in it is accessible
    canAccessSection(section: CourseSection): boolean {
        return section.lectures.some((lecture) => this.canAccessLecture(lecture));
    }

    // Lecture access and status methods
    canAccessLecture(lecture: CourseLecture): boolean {
        // Current lecture is always accessible
        if (lecture.id === this.contentId) {
            return true;
        }

        // Only allow access if the student actually HAS a registration for this content
        // (status != null means the backend created a registration entry)
        // status === null means the student hasn't reached this content yet
        return lecture.status != null;
    }

    getLectureStatusIcon(lecture: CourseLecture): string {
        if (lecture.isPassed) {
            return 'bx-check-circle';
        }

        if (!this.canAccessLecture(lecture)) {
            return 'bx-lock-alt';
        }

        if (lecture.id === this.contentId) {
            return 'bx-play-circle';
        }

        return 'bx-circle';
    }

    onLectureClick(lecture: CourseLecture): void {
        // Don't navigate if lecture is locked
        if (!this.canAccessLecture(lecture)) {
            return;
        }

        // Don't navigate if it's the current lecture
        if (lecture.id === this.contentId) {
            return;
        }

        // Expand the section containing this lecture
        this.expandSectionForContent(lecture.id);

        // Navigate to the lecture
        this.navigateToContent(lecture.id);
    }


    private processContentData(content: ContentDetails | undefined): void {
        this.currentLecture = content || null;
        // Debug: Print currentLecture state
        console.log('🟢 currentLecture:', this.currentLecture);
        this.hasTriggeredConversationalStarter = false;

        if (this.isConversationalEssayRequirement()) {
            this.chatMode = 'ai';
        }

        // Cache PDF URL to prevent iframe reload on change detection
        if (this.currentLecture?.contentType === ContentType.File && this.isPdf(this.currentLecture.contentUrl)) {
            this.safePdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.currentLecture.contentUrl);
        } else {
            this.safePdfUrl = null;
        }

        // Reset video-watch gate for the new content
        const isVideoType = (
            this.currentLecture?.contentType === ContentType.YouTube ||
            this.currentLecture?.contentType === ContentType.Vimeo ||
            this.currentLecture?.contentType === ContentType.Loom
        );
        // If already passed or not a video type, gate is open
        this.videoFullyWatched = !isVideoType || (this.currentLecture?.isPassed ?? false);

        // Destroy old YouTube player when switching content
        if (this.youtubePlayer) {
            try { this.youtubePlayer.destroy(); } catch (_) {}
            this.youtubePlayer = null;
        }

        if (this.currentLecture?.contentUrl) {
            if (this.currentLecture.contentType === ContentType.YouTube) {
                const videoId = this.extractYouTubeId(this.currentLecture.contentUrl);
                if (videoId) {
                    // Defer until the DOM node is rendered
                    setTimeout(() => this.initYouTubePlayer(videoId), 150);
                }
            } else {
                const embedHtml = this.buildEmbedHtml(
                    this.currentLecture.contentUrl,
                    this.currentLecture.contentType
                );
                this.safeContentHtml = this.sanitizer.bypassSecurityTrustHtml(embedHtml);
            }
        } else {
            this.safeContentHtml = null;
        }

        this.passedStudent = this.currentLecture?.isPassed || false;
        this.setAlertMessage();
    }

    // ── YouTube IFrame API ──────────────────────────────────────────────
    private initYouTubePlayer(videoId: string): void {
        const createPlayer = () => {
            const container = document.getElementById('youtube-player');
            if (!container) return;
            this.youtubeWatchStartTime = Date.now();
            this.youtubePlayer = new (window as any).YT.Player('youtube-player', {
                videoId,
                width: '100%',
                height: '500',
                playerVars: { rel: 0, modestbranding: 1 },
                events: {
                    onStateChange: (event: any) => this.onYouTubeStateChange(event),
                },
            });
        };

        const win = window as any;
        if (win.YT && win.YT.Player) {
            createPlayer();
        } else {
            if (!document.getElementById('yt-iframe-api')) {
                const tag = document.createElement('script');
                tag.id = 'yt-iframe-api';
                tag.src = 'https://www.youtube.com/iframe_api';
                document.head.appendChild(tag);
            }
            const prev = win.onYouTubeIframeAPIReady;
            win.onYouTubeIframeAPIReady = () => {
                if (prev) prev();
                createPlayer();
            };
        }
    }

    private onYouTubeStateChange(event: any): void {
        const YT = (window as any).YT;
        if (event.data === YT?.PlayerState?.ENDED) {
            const watchedSeconds = Math.round((Date.now() - this.youtubeWatchStartTime) / 1000);
            this.onVideoEnded(watchedSeconds);
        }
    }

  private onVideoEnded(watchedSeconds: number): void {
    // فتح الباب للامتحان/الأسئلة فوراً (اختياري)
    this.videoFullyWatched = true;

    // استدعاء passStudent لتحديد المحتوى كمكتمل والحصول على nextContentId
    this.contentService.passStudent(this.contentId, this.currentUserId)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
            next: (result) => {
                if (!result) return;

                // تحديث حالة المحتوى الحالي في الواجهة الجانبية
                const current = this.allContents.find((c) => c.id === this.contentId);
                if (current) {
                    current.status = ContentStatus.Finished;
                    current.isPassed = true;
                }
                this.getProgressPercentage();

                // التعامل مع اكتمال البرنامج أو الانتقال للمحتوى التالي
                if (result.nextContentId === -1) {
                    this.checkCourseCompletion(); // تحقق فعلي من اكتمال الدورة
                    this.expandAllSections();
                } else if (result.nextContentId && result.nextContentId > 0) {
                    const next = this.allContents.find((c) => c.id === result.nextContentId);
                    if (next) next.status = ContentStatus.Progressing;
                    setTimeout(() => this.navigateToContent(result.nextContentId!), 500);
                }
            },
            error: (err) => {
                console.error('passStudent failed:', err);
                // يمكن عرض رسالة للمستخدم إذا لزم الأمر
            }
        });
}

    /** Called by the manual "لقد شاهدت الفيديو" button for Vimeo / Loom */
    markVideoWatchedManually(): void {
        this.videoFullyWatched = true;
    }

    private buildEmbedHtml(url: string, contentType: ContentType): string {
        // If already contains iframe, return as-is
        if (url.includes('<iframe')) return url;

        let embedUrl = url;
        if (contentType === ContentType.YouTube) {
            const videoId = this.extractYouTubeId(url);
            if (videoId) embedUrl = `https://www.youtube.com/embed/${videoId}`;
        } else if (contentType === ContentType.Vimeo) {
            const vimeoId = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
            if (vimeoId) embedUrl = `https://player.vimeo.com/video/${vimeoId}`;
        } else if (contentType === ContentType.Loom) {
            const loomId = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/)?.[1];
            if (loomId) embedUrl = `https://www.loom.com/embed/${loomId}`;
        } else {
            return url;
        }
        return `<iframe src="${embedUrl}" width="100%" height="500" frameborder="0" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
    }

    private extractYouTubeId(url: string): string {
        try {
            const parsed = new URL(url);
            if (parsed.hostname.includes('youtu.be')) return parsed.pathname.split('/')[1];
            if (parsed.hostname.includes('youtube.com')) {
                if (parsed.pathname.startsWith('/watch')) return parsed.searchParams.get('v') || '';
                const segments = parsed.pathname.split('/');
                if (['embed', 'v', 'live'].includes(segments[1])) return segments[2];
            }
            return '';
        } catch { return ''; }
    }

    // Navigation Methods - Updated to use IDs
    navigateToNext(): void {
        const nextContentId = this.getNextContentId();
        if (nextContentId && this.canNavigateToContent(nextContentId)) {
            this.navigateToContent(nextContentId);
        }
    }

    navigateToPrevious(): void {
        const prevContentId = this.getPreviousContentId();
        if (prevContentId && this.canNavigateToContent(prevContentId)) {
            this.navigateToContent(prevContentId);
        }
    }

    private async navigateToContent(contentId: number, skipReconnect = false): Promise<void> {
        // Prevent double navigation
        if (this.loading.navigation) return;

        // Set loading state
        this.loading.navigation = true;
        this.error = null;

        try {
            // Load the specific content
            const content = await firstValueFrom(
                this.contentService.getCurrentContent(contentId).pipe(
                    timeout(15000),
                    catchError((err) => {
                        console.error(
                            'Error loading content during navigation:',
                            err
                        );
                        return of(undefined);
                    })
                )
            );

            if (content) {
                this.contentId = content.id;
                this.processContentData(content);

                // Expand section containing the new content
                this.expandSectionForContent(this.contentId);

                // Reset chat states
                this.messages = null;
                this.aiMessages = [];
                this.chatMetadata = null;
                this.hasLoadedInstructorChat = false;
                this.hasLoadedAiChat = false;
            } else {
                this.error = 'فشل في تحميل المحتوى المطلوب.';
            }
        } catch (error) {
            console.error('Navigation error:', error);
            this.error = 'حدث خطأ أثناء التنقل. يرجى المحاولة مرة أخرى.';
        } finally {
            this.loading.navigation = false;
        }

        if (skipReconnect) {
            // Defer reconnect until chat is opened
            this.needsSignalRReconnect = true;
        } else {
            // Reconnect SignalR in background
            this.reconnectSignalRBackground();
        }
    }

private async navigateToContentFast(contentId: number): Promise<void> {

    // 🚫 منع إعادة التنقل لنفس المحتوى
    if (this.contentId === contentId) return;

    // 🧹 تنظيف سريع للـ UI قبل التنقل
    this.loadingContent = true;
    this.safeContentHtml = null;
    this.safePdfUrl = null;

    // Reset chat states
    this.messages = null;
    this.aiMessages = [];
    this.chatMetadata = null;
    this.hasLoadedInstructorChat = false;
    this.hasLoadedAiChat = false;

    // توسيع السيكشن (UI فقط)
    this.expandSectionForContent(contentId);

    this.cdr.detectChanges();

    try {
        // ✅ الحل الأساسي: تحديث الـ URL
        await this.router.navigate([], {
            queryParams: { contentId },
            queryParamsHandling: 'merge'
        });

        // ❗ لا تحمل البيانات هنا
        // ngOnInit هو المسؤول عن loadInitialData()

    } catch (error) {
        console.error('Navigation error:', error);

        // fallback في حالة فشل الـ router (نادر)
        this.needsSignalRReconnect = true;
    } finally {
        this.loadingContent = false;
        this.cdr.markForCheck(); // أفضل مع OnPush
    }
}
    // Updated helper methods to work with IDs
    private getNextContentId(): number | null {
        if (this.allContents.length === 0) return null;

        const currentIndex = this.allContents.findIndex(
            (content) => content.id === this.contentId
        );
        if (currentIndex >= 0 && currentIndex < this.allContents.length - 1) {
            return this.allContents[currentIndex + 1].id;
        }
        return null;
    }

    private getPreviousContentId(): number | null {
        if (this.allContents.length === 0) return null;

        const currentIndex = this.allContents.findIndex(
            (content) => content.id === this.contentId
        );
        if (currentIndex > 0) {
            return this.allContents[currentIndex - 1].id;
        }
        return null;
    }

    private canNavigateToContent(contentId: number): boolean {
        const content = this.allContents.find((c) => c.id === contentId);
        return content
            ? content.status == ContentStatus.Finished ||
                  content.status == ContentStatus.Progressing
            : false;
    }

    canNavigateNext(): boolean {
        const nextContentId = this.getNextContentId();
        return (
            nextContentId !== null && this.canNavigateToContent(nextContentId)
        );
    }

    canNavigatePrevious(): boolean {
        const prevContentId = this.getPreviousContentId();
        return (
            prevContentId !== null && this.canNavigateToContent(prevContentId)
        );
    }

    // Content Type Badge Methods
    getContentTypeBadge(type: ContentType): string {
        switch (type) {
            case ContentType.Vimeo:
                return 'Vimeo';
            case ContentType.YouTube:
                return 'YouTube';
            case ContentType.File:
                return 'ملف';
            case ContentType.Website:
                return 'موقع ويب';
            case ContentType.Loom:
                return 'Loom';
            case ContentType.Image:
                return 'صورة';
            case ContentType.Text:
                return 'نص';
            default:
                return 'غير محدد';
        }
    }

    getContentTypeBadgeClass(type: ContentType): string {
        switch (type) {
            case ContentType.Vimeo:
                return 'badge-vimeo';
            case ContentType.YouTube:
                return 'badge-youtube';
            case ContentType.File:
                return 'badge-file';
            case ContentType.Website:
                return 'badge-website';
            case ContentType.Loom:
                return 'badge-loom';
            case ContentType.Image:
                return 'badge-image';
            case ContentType.Text:
                return 'badge-text';
            default:
                return 'badge-default';
        }
    }

    // Chat Methods
    isConversationalEssayRequirement(): boolean {
        return (
            this.currentLecture?.contentPassingRequirement ===
            ContentPassingRequirement.ConversationalEssay
        );
    }

    canShowInstructorChat(): boolean {
        return (
            !!this.currentLecture?.isInstructorChatEnabled &&
            !this.isConversationalEssayRequirement()
        );
    }

    getChatToggleLabel(): string {
        if (this.isChatOpen) {
            return 'إغلاق الدردشة';
        }

        const manualText = this.currentLecture?.manualPassingInstructions?.trim();
        if (manualText) {
            return manualText;
        }

        return 'فتح الدردشة';
    }

    onChatToggleClick(): void {
        if (this.isConversationalEssayRequirement()) {
            this.openConversationalEssayChat();
            return;
        }

        this.toggleChat();
    }

    toggleChat(): void {
        this.isChatOpen = !this.isChatOpen;

        if (this.isChatOpen) {
            if (this.isConversationalEssayRequirement()) {
                this.chatMode = 'ai';
            }

            // Reconnect SignalR if deferred from navigation
            if (this.needsSignalRReconnect) {
                this.needsSignalRReconnect = false;
                this.reconnectSignalRBackground();
            }

            // Load chat data only when opening chat for the first time
            if (
                this.chatMode === 'instructor' &&
                !this.hasLoadedInstructorChat
            ) {
                this.loadInstructorChatMessages();
            } else if (this.chatMode === 'ai' && !this.hasLoadedAiChat) {
                this.loadAIChat();
            } else if (this.chatMode === 'ai') {
                this.ensureConversationalEssayStarter();
            }

            // Add delay to ensure DOM is ready
            setTimeout(() => {
                if (this.chatMode === 'instructor') {
                    this.scrollToBottom();
                } else {
                    this.scrollAiToBottom();
                }
            }, 100);
        }
    }

    openConversationalEssayChat(): void {
        // Conversational essay must start directly in AI chat mode.
        if (!this.isChatOpen) {
            this.chatMode = 'ai';
            this.toggleChat();
            return;
        }

        if (this.chatMode !== 'ai') {
            this.switchChatMode('ai');
        }

        this.ensureConversationalEssayStarter();
    }

    switchChatMode(mode: 'instructor' | 'ai'): void {
        if (mode === 'instructor' && this.isConversationalEssayRequirement()) {
            return;
        }

        this.chatMode = mode;

        // Load chat data only if not loaded before
        if (mode === 'ai' && !this.hasLoadedAiChat) {
            this.loadAIChat();
        } else if (mode === 'instructor' && !this.hasLoadedInstructorChat) {
            this.loadInstructorChatMessages();
        } else if (mode === 'ai') {
            this.ensureConversationalEssayStarter();
        }

        setTimeout(() => {
            if (mode === 'ai') {
                this.scrollAiToBottom();
            } else {
                this.scrollToBottom();
            }
        }, 100);
    }

    useQuickReply(reply: string): void {
        this.newMessage = reply;
        this.sendMessage();
    }

    getRequiredChars(): number {
        const minutes = this.currentLecture?.minutes || 0;
        return Math.round(Math.min(minutes * 10, 100));
    }

    hasCommentRequirement(): boolean {
        const req = this.currentLecture?.contentPassingRequirement;
        return req === ContentPassingRequirement.Comment;
    }

    sendMessage(): void {
        const trimmed = this.newMessage.trim();
        if (!trimmed || this.loading.sendingMessage) return;

        // لا يوجد حد أدنى للأحرف — الذكاء الاصطناعي يقيّم الفهم
        this.chatValidationError = '';

        this.loading.sendingMessage = true;
        const originalMessage = this.newMessage;
        this.newMessage = '';

        // نوع Comment: يجب دائماً استخدام HTTP للحصول على نتيجة تقييم AI
        // SignalR لا يُرجع meetsRequirements لذا لا نستخدمه للاجتياز
        const isStudentInCommentContent = this.hasCommentRequirement()
            && this.chatMetadata?.instructorId !== this.currentUserId
            && !this.chatMetadata?.mentors?.some(m => m.id === this.currentUserId);

        if (
            this.isSignalRConnected &&
            this.currentLecture?.userContentRegistrationId &&
            !isStudentInCommentContent
        ) {
            try {
                // Add message to local chat immediately for instant display
                const localMsg: Message = {
                    textMessage: trimmed,
                    userId: this.currentUserId,
                    userName: '',
                    messageDate: new Date(),
                };
                if (this.messages) {
                    this.messages.push(localMsg);
                } else {
                    this.messages = [localMsg];
                }

                this.chatService.sendMessage(
                    this.currentLecture.userContentRegistrationId,
                    trimmed,
                    this.contentId
                );
                this.loading.sendingMessage = false;
                this.scrollToBottom();
                // الشات يبقى مفتوحاً — الانتقال فقط بعد تأكيد AI
                this.cdr.detectChanges();
            } catch (error) {
                console.error('SignalR send message failed:', error);
                this.newMessage = originalMessage;
                this.loading.sendingMessage = false;
                alert('فشل في إرسال الرسالة. يرجى المحاولة مرة أخرى.');
            }
        } else {
            this.sendMessageViaHttp(trimmed, originalMessage, true);
        }
    }

    // ── Voice Recording Methods ─────────────────────────────────────────

    isInstructor(msg: Message): boolean {
        if (msg.isInstructor !== undefined) return msg.isInstructor;
        if (!this.chatMetadata) return msg.userId !== this.currentUserId;
        return msg.userId === this.chatMetadata.instructorId
            || this.chatMetadata.mentors?.some(m => m.id === msg.userId);
    }

    getMessageProfileImage(msg: Message): string {
        if (!this.chatMetadata) return '';
        if (msg.userId === this.chatMetadata.instructorId) return this.chatMetadata.instructorProfileImage || '';
        const mentor = this.chatMetadata.mentors?.find(m => m.id === msg.userId);
        if (mentor) return mentor.profileImage || '';
        return '';
    }

    hasMessageAttachments(msg: Message): boolean {
        return !!msg.imageUrl || !!msg.attachmentUrl || !!msg.audioUrl;
    }

    isAudioMessage(text: string): boolean {
        return text?.startsWith('data:audio/');
    }

    isImageMessage(text: string): boolean {
        return text?.startsWith('data:image/');
    }

    isFileMessage(text: string): boolean {
        return text?.startsWith('data:application/') || text?.startsWith('data:text/');
    }

    onFileSelected(event: Event, type: 'image' | 'file'): void {
        const input = event.target as HTMLInputElement;
        if (!input.files?.length) return;
        const file = input.files[0];

        const maxSize = type === 'image' ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
        if (file.size > maxSize) {
            this.chatValidationError = type === 'image' ? 'حجم الصورة يجب أن لا يتجاوز 5 ميجابايت' : 'حجم الملف يجب أن لا يتجاوز 10 ميجابايت';
            input.value = '';
            return;
        }
        this.chatValidationError = '';

        const reader = new FileReader();
        reader.onloadend = () => {
            const base64 = reader.result as string;
            this.loading.sendingMessage = true;
            this.sendFileViaHttp(base64, type === 'image' ? file : undefined, type === 'file' ? file : undefined, undefined);
        };
        reader.readAsDataURL(file);
        input.value = '';
    }

    openImagePreview(src: string): void {
        window.open(src, '_blank');
    }

    async startRecording(): Promise<void> {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mediaRecorder = new MediaRecorder(stream, { mimeType: this.getSupportedMimeType() });
            this.audioChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                // Stop all tracks to release the microphone
                stream.getTracks().forEach(track => track.stop());
            };

            this.mediaRecorder.start();
            this.isRecording = true;
            this.recordingStartTime = Date.now();
            this.updateRecordingTimer();
        } catch (error) {
            console.error('Error accessing microphone:', error);
            alert('لا يمكن الوصول إلى الميكروفون. يرجى التحقق من الأذونات.');
        }
    }

    stopRecording(): void {
        if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') return;

        const recordedSeconds = Math.floor((Date.now() - this.recordingStartTime) / 1000);

        this.mediaRecorder.onstop = () => {
            // Stop all tracks
            this.mediaRecorder?.stream.getTracks().forEach(track => track.stop());
            this.clearRecordingTimer();

            // لا حد أدنى لمدة التسجيل الصوتي للطالب
            const audioBlob = new Blob(this.audioChunks, { type: this.getSupportedMimeType() });
            this.sendVoiceMessage(audioBlob);
            this.isRecording = false;
        };

        this.mediaRecorder.stop();
    }

    cancelRecording(): void {
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.onstop = () => {
                this.mediaRecorder?.stream.getTracks().forEach(track => track.stop());
            };
            this.mediaRecorder.stop();
        }
        this.clearRecordingTimer();
        this.isRecording = false;
        this.audioChunks = [];
    }

    private sendVoiceMessage(audioBlob: Blob): void {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64Audio = reader.result as string;
            this.loading.sendingMessage = true;
            this.sendFileViaHttp(base64Audio, undefined, undefined, audioBlob);
        };
        reader.readAsDataURL(audioBlob);
    }

    private getSupportedMimeType(): string {
        const types = ['audio/webm', 'audio/ogg', 'audio/mp4'];
        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) return type;
        }
        return 'audio/webm'; // fallback
    }

    private updateRecordingTimer(): void {
        this.recordingInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - this.recordingStartTime) / 1000);
            const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
            const seconds = (elapsed % 60).toString().padStart(2, '0');
            this.recordingTime = `${minutes}:${seconds}`;
        }, 1000);
    }

    private clearRecordingTimer(): void {
        if (this.recordingInterval) {
            clearInterval(this.recordingInterval);
            this.recordingInterval = null;
        }
        this.recordingTime = '00:00';
    }

    // ── End Voice Recording ─────────────────────────────────────────────

   private sendMessageViaHttp(message: string, originalMessage: string, autoNavigate = false): void {

    // 🛡️ حماية
    if (!this.contentId || this.contentId <= 0) {
        console.error('Blocked sendMessageViaHttp: invalid contentId', this.contentId);
        this.chatValidationError = 'لا يمكن إرسال الرسالة: لا يوجد محتوى صالح.';
        return;
    }

    const formData = new FormData();
    formData.append('ContentId', this.contentId.toString());
    formData.append('RegistrationId', (this.currentLecture?.userContentRegistrationId ?? 0).toString());
    formData.append('Comment', message);

    // ⚡ عرض الرسالة فورًا (Optimistic UI)
    const localMsg: Message = {
        textMessage: message,
        userId: this.currentUserId,
        userName: '',
        messageDate: new Date(),
    };

    if (this.messages) {
        this.messages.push(localMsg);
    } else {
        this.messages = [localMsg];
    }

    this.loading.sendingMessage = false;
    this.scrollToBottom();

    this.contentService
        .sendMessage(formData)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
            next: async (response: PassResponse | undefined) => {

                // ✅ إذا AI قرر الاجتياز (meetsRequirements = true)
                if (response?.meetsRequirements) {

                    // تحديث حالة الدرس الحالي
                    const current = this.allContents.find(c => c.id === this.contentId);
                    if (current) {
                        current.isPassed = true;
                        current.status = ContentStatus.Finished;
                    }
                    if (this.currentLecture) {
                        this.currentLecture.isPassed = true;
                    }
                    this.passedStudent = true;
                    this.getProgressPercentage();

                    this.isChatOpen = false;
                    this.cdr.detectChanges();

                    if (response.nextContentId && response.nextContentId > 0) {
                        const next = this.allContents.find(c => c.id === response.nextContentId);
                        if (next) next.status = ContentStatus.Progressing;
                        await this.navigateToContentFast(response.nextContentId);
                        return;
                    }

                    if (response.nextContentId === -1) {
                        this.checkCourseCompletion();
                        this.expandAllSections();
                    }

                } else {
                    // ❌ AI لم يُجزِ الاجتياز — الشات يبقى مفتوحاً لاستقبال رد AI
                    this.cdr.detectChanges();
                    this.scrollToBottom();
                }
            },

            error: (error) => {
                console.error('Send message failed:', error);

                // ❌ rollback للـ optimistic UI
                if (this.messages) {
                    const idx = this.messages.indexOf(localMsg);
                    if (idx > -1) this.messages.splice(idx, 1);
                }

                this.newMessage = originalMessage;
                this.chatValidationError =
                    error?.error?.Message || 'فشل في إرسال الرسالة. يرجى المحاولة مرة أخرى.';
            },
        });
}
    private sendFileViaHttp(base64ForPreview: string, imageFile?: File, attachmentFile?: File, audioBlob?: Blob): void {
        // حماية: منع إرسال الملف لو contentId غير صالح
        if (!this.contentId || this.contentId <= 0) {
            console.error('Blocked sendFileViaHttp: invalid contentId', this.contentId);
            this.chatValidationError = 'لا يمكن إرسال الملف: لا يوجد محتوى صالح.';
            return;
        }
        const formData = new FormData();
        formData.append('ContentId', this.contentId.toString());
        formData.append('RegistrationId', (this.currentLecture?.userContentRegistrationId ?? 0).toString());
        if (imageFile) {
            formData.append('ImageFile', imageFile);
        }
        if (attachmentFile) {
            formData.append('AttachmentFile', attachmentFile);
        }
        if (audioBlob) {
            const ext = this.getSupportedMimeType().split('/')[1] || 'webm';
            formData.append('AudioFile', audioBlob, `voice.${ext}`);
        }

        const localMsg: Message = {
            textMessage: base64ForPreview,
            userId: this.currentUserId,
            userName: '',
            messageDate: new Date(),
        };
        if (this.messages) {
            this.messages.push(localMsg);
        } else {
            this.messages = [localMsg];
        }
        this.loading.sendingMessage = false;
        this.scrollToBottom();

        this.contentService
            .sendMessage(formData)
            .pipe(
                takeUntil(this.destroy$),
            )
            .subscribe({
                next: (response: PassResponse | undefined) => {
                    if (this.passedStudent || this.currentLecture?.isPassed) {
                        return;
                    }
                    // التسجيل الصوتي: إذا أعاد السيرفر meetsRequirements=true انتقل
                    if (response?.meetsRequirements && response?.nextContentId) {
                        this.handleMessageConfirmation({ nextContentId: response.nextContentId });
                        return;
                    }
                    // إذا لم يُجز → الشات يبقى مفتوحاً (نادر للصوت لكن نتعامل معه)
                    this.isChatOpen = true;
                    this.cdr.detectChanges();
                },
                error: (error) => {
                    console.error('Send file failed:', error);
                    if (this.messages) {
                        const idx = this.messages.indexOf(localMsg);
                        if (idx > -1) this.messages.splice(idx, 1);
                    }
                    this.chatValidationError = error?.error?.Message || 'فشل في إرسال الملف. يرجى المحاولة مرة أخرى.';
                },
            });
    }

    // sendAiMessage(): void {
    //     const trimmed = this.prompt.trim();
    //     if (!trimmed || this.loading.sendingAiMessage) return;

    //     const userMessage: ContentAIChatMessage = {
    //         messageText: trimmed,
    //         role: AIChatRole.User,
    //         sentAt: new Date(),
    //     };

    //     this.aiMessages.push(userMessage);
    //     this.prompt = '';
    //     this.scrollAiToBottom();

    //     this.loading.sendingAiMessage = true;
    //     this.aiIsThinking = true;

    //     const sendMessage: SendAIMessage = {
    //         contentId: this.contentId,
    //         question: trimmed,
    //     };

    //     this.contentService
    //         .sendAIMessage(sendMessage)
    //         .pipe(
    //             takeUntil(this.destroy$),
    //             finalize(() => {
    //                 this.loading.sendingAiMessage = false;
    //                 this.aiIsThinking = false;
    //             })
    //         )
    //         .subscribe({
    //             next: (response: string | undefined) => {
    //                 if (response) {
    //                     const aiResponse: ContentAIChatMessage = {
    //                         messageText: response,
    //                         role: AIChatRole.Assistant,
    //                         sentAt: new Date(),
    //                     };
    //                     this.aiMessages.push(aiResponse);
    //                 }
    //                 this.scrollAiToBottom();
    //             },
    //             error: (error) => {
    //                 console.error('Send AI message failed:', error);
    //                 this.aiMessages = this.aiMessages.filter(
    //                     (msg) => msg !== userMessage
    //                 );
    //                 alert(
    //                     'فشل في إرسال الرسالة للمساعد الذكي. يرجى المحاولة مرة أخرى.'
    //                 );
    //             },
    //         });
    // }

    // SignalR Methods
    
    sendAiMessage(): void {
        const trimmed = this.prompt.trim();
        if (!trimmed || this.loading.sendingAiMessage) return;

        const userMessage: ContentAIChatMessage = {
            messageText: trimmed,
            role: AIChatRole.User,
            sentAt: new Date(),
        };

        this.aiMessages.push(userMessage);
        this.prompt = '';
        this.scrollAiToBottom();

        this.loading.sendingAiMessage = true;
        this.aiIsThinking = true;

        const sendMessage: SendAIMessage = {
            contentId: this.contentId,
            question: trimmed,
        };

        this.contentService
            .sendAIMessage(sendMessage)
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => {
                    this.loading.sendingAiMessage = false;
                    this.aiIsThinking = false;
                })
            )
            .subscribe({
                next: (response: AiChatResponse | undefined) => {
                    if (response) {
                        const aiResponse: ContentAIChatMessage = {
                            messageText: response.reply,
                            role: AIChatRole.Assistant,
                            sentAt: new Date(),
                            videoTaskId: response.videoTaskId,
                            videoStatus: response.videoTaskId
                                ? 'processing'
                                : undefined,
                        };
                        
                        this.aiMessages.push(aiResponse);
                        
                        // Start polling for video if we have a task ID
                        if (response.videoTaskId) {
                            this.pollVideoStatus(response.videoTaskId, this.aiMessages.length - 1);
                        }

                        this.handleAiProgressionResponse(response);
                    }
                    this.scrollAiToBottom();
                },
                error: (error) => {
                    console.error('Send AI message failed:', error);
                    this.aiMessages = this.aiMessages.filter(
                        (msg) => msg !== userMessage
                    );
                    alert(
                        'فشل في إرسال الرسالة للمساعد الذكي. يرجى المحاولة مرة أخرى.'
                    );
                },
            });
    }

    private handleAiProgressionResponse(response: AiChatResponse): void {
        if (!response?.meetsRequirements) return;

        if (this.currentLecture) {
            this.currentLecture.isPassed = true;
        }
        this.passedStudent = true;
        this.getProgressPercentage();

        // اعرض رسالة الاجتياز للطالب أولاً ثم أغلق الشات وانتقل بعد 3 ثوانٍ
        this.scrollAiToBottom();
        this.cdr.detectChanges();

        setTimeout(async () => {
            this.isChatOpen = false;
            this.cdr.detectChanges();

            const nextId = response.nextContentId;

            if (!nextId || nextId === 0) {
                this.checkCourseCompletion();
                return;
            }

            if (nextId === -1) {
                this.checkCourseCompletion();
                this.expandAllSections();
                return;
            }

            const next = this.allContents.find(c => c.id === nextId);
            if (next) next.status = ContentStatus.Progressing;
            this.navigateToContentFast(nextId);
        }, 4000);
    }

    // Add this new method for polling video status
   
private pollVideoStatus(videoTaskId: string, messageIndex: number): void {
    const maxAttempts = 90; // 3 minutes with 2 second intervals (increased for HeyGen)
    let attempts = 0;

    const poll = () => {
        if (attempts >= maxAttempts) {
            // Timeout - update message status
            if (this.aiMessages[messageIndex]) {
                this.aiMessages[messageIndex].videoStatus = 'failed';
                console.error('Video generation timeout after 3 minutes');
            }
            return;
        }

        attempts++;
        console.log(`Polling video status - Attempt ${attempts}/${maxAttempts} for task: ${videoTaskId}`);

        this.contentService.checkVideoStatus(videoTaskId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (statusData) => {
                    console.log('Video status response:', statusData);

                    if (!statusData) {
                        console.warn('No status data received, retrying...');
                        setTimeout(poll, 2000);
                        return;
                    }

                    const status = statusData.status?.toLowerCase();

                    if (status === 'completed' && statusData.videoUrl) {
                        // Success! Update the message with video URL
                        console.log('Video completed successfully:', statusData.videoUrl);
                        if (this.aiMessages[messageIndex]) {
                            this.aiMessages[messageIndex].videoUrl = statusData.videoUrl;
                            this.aiMessages[messageIndex].videoStatus = 'completed';
                        }
                    } else if (status === 'failed' || status === 'error') {
                        console.error('Video generation failed with status:', status);
                        if (this.aiMessages[messageIndex]) {
                            this.aiMessages[messageIndex].videoStatus = 'failed';
                        }
                    } else if (status === 'processing' || status === 'pending' || status === 'queued') {
                        // Still processing, poll again
                        console.log('Video still processing, checking again in 2 seconds...');
                        setTimeout(poll, 2000);
                    } else {
                        // Unknown status, keep polling
                        console.warn('Unknown status received:', status, '- continuing to poll');
                        setTimeout(poll, 2000);
                    }
                },
                error: (error) => {
                    console.error('Video status check failed:', error);
                    
                    // Don't fail immediately on error, keep trying
                    if (attempts < maxAttempts) {
                        console.log('Retrying after error...');
                        setTimeout(poll, 2000);
                    } else {
                        if (this.aiMessages[messageIndex]) {
                            this.aiMessages[messageIndex].videoStatus = 'failed';
                        }
                    }
                }
            });
    };

    // Start polling after 3 seconds (give HeyGen time to register the task)
    console.log('Starting video polling in 3 seconds for task:', videoTaskId);
    setTimeout(poll, 3000);
}
        
    
    
    
    
    
    
    
    
    
    
    
    
    private async connectToSignalR(): Promise<void> {
        if (!this.currentLecture?.userContentRegistrationId) return;

        await this.chatService.startConnection(
            this.currentLecture.userContentRegistrationId
        );

        this.subscribeToSignalRMessages();
        this.isSignalRConnected = true;
    }

    private subscribeToSignalRMessages(): void {
        this.chatService.hubConnection?.on(
            'ReceiveMessage',
            (signalRMessage: any) => {
                // Handle both ChatHub format (senderId/message/arName/sentAt)
                // and ChatInContent format (userId/textMessage/userName/messageDate)
                const senderId = signalRMessage.senderId || signalRMessage.userId;
                if (senderId === this.currentUserId) {
                    return;
                }

                const newMessage: Message = {
                    textMessage: signalRMessage.message || signalRMessage.textMessage || '',
                    userId: senderId,
                    userName: signalRMessage.arName || signalRMessage.userName || '',
                    messageDate: new Date(signalRMessage.sentAt || signalRMessage.messageDate),
                    audioUrl: signalRMessage.audioUrl,
                    imageUrl: signalRMessage.imageUrl,
                    attachmentUrl: signalRMessage.attachmentUrl,
                    isAiAutoReply: signalRMessage.isAiAutoReply || false,
                };

                if (this.messages) {
                    this.messages.push(newMessage);
                } else {
                    this.messages = [newMessage];
                }

                this.scrollToBottom();
                this.cdr.detectChanges();

                // إذا أرسل AI رد الاجتياز → اعرض الرسالة ثم أغلق الشات وانتقل
                if (signalRMessage.meetsRequirements === true && signalRMessage.isAiAutoReply) {
                    setTimeout(() => {
                        this.ngZone.run(() => {
                            this.handleMessageConfirmation({
                                nextContentId: signalRMessage.nextContentId ?? null
                            });
                        });
                    }, 3000); // 3 ثوان ليقرأ الطالب رسالة الاجتياز
                }
            }
        );
    }

    private reconnectSignalRBackground(): void {
        this.disconnectSignalR()
            .then(() => this.connectToSignalR())
            .catch((err) => console.error('SignalR background reconnection error:', err));
    }

    private async disconnectSignalR(): Promise<void> {
        if (this.isSignalRConnected && this.chatService.hubConnection) {
            this.chatService.hubConnection.off('ReceiveMessage');
            this.chatService.hubConnection.off('MessageRead');

            await this.chatService.hubConnection
                .stop()
                .catch((err) => console.error('Error stopping SignalR:', err));

            this.isSignalRConnected = false;
        }
    }

    // Chat loading methods
    private loadInstructorChatMessages(): void {
        if (this.hasLoadedInstructorChat || this.loading.chat) return;

        this.loading.chat = true;
        this.getChat()
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => (this.loading.chat = false))
            )
            .subscribe({
                next: (chat) => {
                    if (chat) {
                        this.chatMetadata = chat;
                        this.messages = chat.messages || [];
                    } else {
                        this.messages = [];
                    }
                    this.hasLoadedInstructorChat = true;
                    setTimeout(() => this.scrollToBottom(), 100);
                },
                error: (err) => {
                    console.error('Error loading instructor chat:', err);
                    this.messages = [];
                    this.hasLoadedInstructorChat = true;
                },
            });
    }

    loadAIChat(): void {
        if (this.hasLoadedAiChat || this.loading.aiChat) return;

        this.loading.aiChat = true;
        this.contentService
            .getAiChat(this.contentId)
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => (this.loading.aiChat = false))
            )
            .subscribe({
                next: (aiMessages: ContentAIChatMessage[] | undefined) => {
                    this.aiMessages = aiMessages || [];
                    this.hasLoadedAiChat = true;
                    this.ensureConversationalEssayStarter();
                    setTimeout(() => this.scrollAiToBottom(), 100);
                },
                error: (err) => {
                    console.error('Error loading AI chat:', err);
                    this.aiMessages = [];
                    this.hasLoadedAiChat = true;
                },
            });
    }

    private ensureConversationalEssayStarter(): void {
        if (!this.isConversationalEssayRequirement()) return;
        if (!this.isChatOpen || this.chatMode !== 'ai') return;
        if (this.loading.aiChat || this.loading.sendingAiMessage || this.aiIsThinking) return;
        if (this.hasTriggeredConversationalStarter || (this.aiMessages?.length || 0) > 0) return;

        this.hasTriggeredConversationalStarter = true;
        this.requestConversationalEssayStarter();
    }

    private requestConversationalEssayStarter(): void {
        const manual = this.currentLecture?.manualPassingInstructions?.trim();
        const starterPrompt = manual
            ? `ابدأ الاختبار التحاوري المقالي الآن. التعليمات: ${manual}. اطرح أول سؤال على الطالب بصياغة واضحة ثم انتظر الإجابة.`
            : 'ابدأ الاختبار التحاوري المقالي الآن. اطرح أول سؤال تقييمي على الطالب ثم انتظر إجابته.';

        const sendMessage: SendAIMessage = {
            contentId: this.contentId,
            question: starterPrompt,
        };

        this.loading.sendingAiMessage = true;
        this.aiIsThinking = true;

        this.contentService
            .sendAIMessage(sendMessage)
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => {
                    this.loading.sendingAiMessage = false;
                    this.aiIsThinking = false;
                })
            )
            .subscribe({
                next: (response: AiChatResponse | undefined) => {
                    if (response?.reply) {
                        this.aiMessages.push({
                            messageText: response.reply,
                            role: AIChatRole.Assistant,
                            sentAt: new Date(),
                            videoTaskId: response.videoTaskId,
                            videoStatus: response.videoTaskId
                                ? 'processing'
                                : undefined,
                        });

                        if (response.videoTaskId) {
                            this.pollVideoStatus(
                                response.videoTaskId,
                                this.aiMessages.length - 1
                            );
                        }

                        this.handleAiProgressionResponse(response);
                    }

                    this.scrollAiToBottom();
                },
                error: () => {
                    // Allow retry when user closes and reopens chat.
                    this.hasTriggeredConversationalStarter = false;
                },
            });
    }

    // Student pass method
    async passStudent(): Promise<void> {
        this.loading.navigation = true;

        try {
            await firstValueFrom(
                this.contentService.passStudent(
                    this.contentId,
                    this.currentUserId
                )
            );

            this.passedStudent = true;

            // Update the current content status in the flattened array
            const content = this.allContents.find(
                (c) => c.id === this.contentId
            );
            if (content) {
                content.status = ContentStatus.Finished;
                content.isPassed = true; // Keep for backward compatibility if needed
            }
        } catch (error) {
            console.error('Error passing student:', error);
            alert('حدث خطأ أثناء تحديث حالة الطالب. يرجى المحاولة مرة أخرى.');
        } finally {
            this.loading.navigation = false;
        }

        // Reconnect SignalR in background (non-blocking)
        this.reconnectSignalRBackground();
    }

    // Scroll Methods
    scrollToBottom(): void {
        setTimeout(() => {
            try {
                if (this.messagesContainer?.nativeElement) {
                    this.messagesContainer.nativeElement.scrollTop =
                        this.messagesContainer.nativeElement.scrollHeight;
                }
            } catch (err) {
                console.error('Scroll error:', err);
            }
        }, 100);
    }

    scrollAiToBottom(): void {
        setTimeout(() => {
            try {
                if (this.aiMessagesContainer?.nativeElement) {
                    this.aiMessagesContainer.nativeElement.scrollTop =
                        this.aiMessagesContainer.nativeElement.scrollHeight;
                }
            } catch (err) {
                console.error('AI Scroll error:', err);
            }
        }, 100);
    }

    // Helper Methods
    setAlertMessage(): void {
        if (!this.currentLecture) return;

        switch (this.currentLecture.contentPassingRequirement) {
            // case ContentPassingRequirement.Comment:
            //     this.alertMessage = 'اضف تعليق للنجاح فى هذا المحتوى';
            //     break;
            case ContentPassingRequirement.Exam:
                this.alertMessage = 'قم بحل الاسئله للنجاح فى هذا المحتوى';
                break;
            case ContentPassingRequirement.Manually:
                this.alertMessage = 'سيقوم المدرب بتحديد نجاحك فى هذا المحتوى';
                break;
            case ContentPassingRequirement.AiExam:
                this.alertMessage =
                    'قم بحل الاسئله التى يقدمها الذكاء الاصطناعى للنجاح فى هذا المحتوى';
                break;
            case ContentPassingRequirement.ConversationalEssay:
                this.alertMessage =
                    'ابدأ حوار التقييم مع نظام CPS، وسيتم اجتياز المرحلة بناء على جودة إجاباتك';
                break;
        }
    }

    getUserInitials(userName: string): string {
        if (!userName) return '?';
        const words = userName.trim().split(' ');
        if (words.length === 1) {
            return words[0].charAt(0).toUpperCase();
        }
        return (
            words[0].charAt(0) + words[words.length - 1].charAt(0)
        ).toUpperCase();
    }

    // Mobile Methods
    toggleMobileSidebar(): void {
        this.isMobileSidebarOpen = !this.isMobileSidebarOpen;
    }

    // API Methods
    private getChat() {
        return this.contentService.getContentChat(
            this.contentId,
            this.currentUserId,
            this.programId
        );
    }

    // Exam Methods
    takeExam(): void {
        if (
            this.currentLecture?.contentPassingRequirement ===
            ContentPassingRequirement.Exam
        ) {
            this.router.navigate([
                '/exam',
                this.currentLecture.id,
                this.programId,
            ]);
        } else if (
            this.currentLecture?.contentPassingRequirement ===
            ContentPassingRequirement.AiExam
        ) {
            this.router.navigate([
                '/ai-exam',
                this.currentLecture.id,
                this.programId,
            ]);
        }
    }

    // course completion

    etTotalCourseDuration(): number {
        if (!this.courseStructure?.sections) return 0;

        let totalMinutes = 0;
        this.courseStructure.sections.forEach((section) => {
            section.lectures.forEach((lecture) => {
                totalMinutes += lecture.minutes || 0;
            });
        });

        return totalMinutes;
    }

    /**
     * Navigate to course overview page
     */
    goToCourseOverview(): void {
        // Implement navigation to course overview
        // Example: this.router.navigate(['/courses', this.courseId]);
        console.log('Navigating to course overview...');
    }

    /**
     * Navigate to next course if available
     */
    goToNextCourse(): void {
        // Implement navigation to next course
        // Example: this.router.navigate(['/courses', this.nextCourseId]);
        console.log('Navigating to next course...');
    }

    /**
     * Share achievement on social media or copy link
     */
    shareAchievement(): void {
        // Implement share functionality
        const shareText = `🎉 لقد أكملت دورة "${this.courseStructure?.title}" بنجاح!`;

        if (navigator.share) {
            navigator
                .share({
                    title: 'إكمال الدورة',
                    text: shareText,
                    url: window.location.href,
                })
                .catch((err) => {
                    console.log('Error sharing:', err);
                    this.copyToClipboard(shareText);
                });
        } else {
            this.copyToClipboard(shareText);
        }
    }

    /**
     * Copy text to clipboard
     */
    private copyToClipboard(text: string): void {
        navigator.clipboard
            .writeText(text)
            .then(() => {
                // Show success message
                console.log('تم نسخ النص بنجاح');
                // You can show a toast notification here
            })
            .catch(() => {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = text;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
            });
    }

    /**
     * Set course completion state
     * Call this method when the user completes all lectures
     */
    setCourseCompletion(completed: boolean): void {
        this.showCourseCompletion = completed;

        if (completed) {
            // Close chat if open
            this.isChatOpen = false;

            // Fetch certificate URL
            this.programsService.getProgramTemplate(this.programId).subscribe(
                (details: ProgramCertificateDetails | undefined) => {
                    this.certificateUrl = details?.templateUrl || null;
                    this.cdr.markForCheck();
                },
                (err: any) => {
                    this.certificateUrl = null;
                }
            );
            // You can add analytics tracking here
            // this.trackCourseCompletion();
        } else {
            this.certificateUrl = null;
        }
    }

    downloadCertificate(): void {
        if (this.certificateUrl) {
            window.open(this.certificateUrl, '_blank');
        }
    }

    /**
     * Track course completion for analytics
     */
    // private trackCourseCompletion(): void {
    //     // Implement your analytics tracking
    //     console.log('Course completed:', {
    //         courseId: this.courseStructure?.id,
    //         courseTitle: this.courseStructure?.title,
    //         completionTime: new Date(),
    //         totalLectures: this.getTotalLecturesCount(),
    //         totalDuration: this.getTotalCourseDuration(),
    //     });
    // }

    /**
     * Check if course is completed
     * You should call this method whenever lecture progress changes
     */
    checkCourseCompletion(): void {
        if (!this.courseStructure?.sections) return;

        // أولاً: تحقق محلي سريع — لو في محتوى غير مكتمل أصلاً فلا داعي لطلب السيرفر
        const allLocallyPassed = this.courseStructure.sections.every(
            (section) => section.lectures.every((lecture) => lecture.isPassed)
        );

        if (!allLocallyPassed) {
            this.setCourseCompletion(false);
            return;
        }

        // إذا بدا محلياً أن الكل مكتمل، تحقق من السيرفر للتأكيد قبل إظهار رسالة الاكتمال
        this.contentService.getCourseProgress(this.programId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res: any) => {
                    const percentage = res?.data ?? res;
                    const isFullyComplete = percentage >= 100;
                    if (isFullyComplete) {
                        setTimeout(() => {
                            this.setCourseCompletion(true);
                        }, 1000);
                    } else {
                        this.setCourseCompletion(false);
                    }
                },
                error: () => {
                    // عند فشل الطلب لا نُظهر رسالة الاكتمال
                    this.setCourseCompletion(false);
                }
            });
    }

    getTotalCourseDuration(): number {
        if (!this.courseStructure?.sections) return 0;

        let totalMinutes = 0;
        this.courseStructure.sections.forEach((section) => {
            section.lectures.forEach((lecture) => {
                totalMinutes += lecture.minutes || 0;
            });
        });

        return totalMinutes;
    }

    isPdf(url: string | undefined): boolean {
        if (!url) return false;
        return url.toLowerCase().endsWith('.pdf');
    }

    getSafePdfUrl(url: string): SafeResourceUrl {
        return this.sanitizer.bypassSecurityTrustResourceUrl(url);
    }
}
