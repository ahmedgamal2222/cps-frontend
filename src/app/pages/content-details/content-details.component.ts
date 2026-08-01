import {
    AfterViewInit,
    Component,
    ElementRef,
    HostListener,
    OnInit,
    ViewChild,
    OnDestroy,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ContentService } from '../../services/content.service';
import { CommonModule } from '@angular/common';
import {
    ChatMetadata,
    ContentDetails,
    LoadingState,
    Message,
    NextContentResponse,
    PassResponse,
    SendMessage,
} from '../../models/content/content';

import {
    ContentPassingRequirement,
    ContentType,
} from '../../models/program/programs';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import {
    forkJoin,
    Observable,
    Subject,
    finalize,
    catchError,
    of,
    firstValueFrom,
} from 'rxjs';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../services/authr/auth.service';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { SharedService } from '../../shared/shared.service';
import { takeUntil } from 'rxjs/operators';
import { ChatService } from '../../services/chat.service';

@Component({
    selector: 'app-instructor-content-details',
    imports: [
        CommonModule,
        InnerPageBannerComponent,
        NgxSpinnerModule,
        FormsModule,
        RouterLink,
    ],
    templateUrl: './content-details.component.html',
    styleUrl: './content-details.component.scss',
})
export class InstructorContentDetailsComponent
    implements OnInit, AfterViewInit, OnDestroy
{
    private readonly defaultChatSafeEndPadding = 16;
    private readonly goTopSafeGap = 24;

    // Student-specific data
    content: ContentDetails | null = null;
    contentId!: number;
    studentId!: string;
    programId!: number;
    
    // UI State
    ContentType = ContentType;
    ContentPassingRequirement = ContentPassingRequirement;
    alertMessage = '';
    passedStudent: boolean = false;
    safeContentHtml: SafeHtml | null = null;
    safePdfUrl: SafeResourceUrl | null = null;
    chatValidationError: string = '';
    
    // Chat
    messages: Message[] | null = null;
    newMessage: string = '';
    currentUserId: string = '';
    isSignalRConnected: boolean | null = null; // null = connecting, false = disconnected, true = connected

    // Quick replies from API
    quickReplies: string[] = [];
    isLoadingReplies = false;

    // Quick reply modal
    showReplyPreviewModal = false;
    previewReplyText = '';

    // Edit/delete message state
    editingMessageId: number | null = null;
    editingText = '';
    isDeletingMessageId: number | null = null;

    // UI state
    showAttachmentMenu = false;
    chatSafeEndPadding = this.defaultChatSafeEndPadding;

    // Voice recording
    isRecording = false;
    recordingTime = '00:00';
    private mediaRecorder: MediaRecorder | null = null;
    private audioChunks: Blob[] = [];
    private recordingInterval: any = null;
    private recordingStartTime = 0;
    
    // Navigation
    nextPreviewContent!: NextContentResponse[] | undefined;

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
    error: string | null = null;

    @ViewChild('messagesContainer') messagesContainer!: ElementRef;

    // Destroy subject for cleanup
    private destroy$ = new Subject<void>();

    constructor(
        private route: ActivatedRoute,
        private contentService: ContentService,
        private spinner: NgxSpinnerService,
        private sanitizer: DomSanitizer,
        private router: Router,
        private authService: AuthService,
        private chatService: ChatService
    ) {
        this.authService.currentUser
            .pipe(takeUntil(this.destroy$))
            .subscribe((user) => {
                this.currentUserId = user?.id!;
            });
    }

    ngOnInit(): void {
        this.route.params
            .pipe(takeUntil(this.destroy$))
            .subscribe(async (params) => {
                this.contentId = +params['contentId'];
                this.studentId = params['userId'];
                this.programId = +params['programId'];

                await this.loadInitialData();
                await this.disconnectSignalR();
                await this.connectToSignalR();
            });
    }

    ngAfterViewInit(): void {
        this.scrollToBottom();
        this.updateChatSafeArea();
    }

    @HostListener('window:scroll')
    onWindowScroll(): void {
        this.updateChatSafeArea();
    }

    @HostListener('window:resize')
    onWindowResize(): void {
        this.updateChatSafeArea();
    }

    ngOnDestroy(): void {
        this.disconnectSignalR();
        this.destroy$.next();
        this.destroy$.complete();
    }

    private updateChatSafeArea(): void {
        if (typeof window === 'undefined') {
            this.chatSafeEndPadding = this.defaultChatSafeEndPadding;
            return;
        }

        const goTopElement = document.querySelector('.go-top') as HTMLElement | null;
        if (!goTopElement) {
            this.chatSafeEndPadding = this.defaultChatSafeEndPadding;
            return;
        }

        const styles = window.getComputedStyle(goTopElement);
        const isVisible = styles.display !== 'none' && styles.visibility !== 'hidden' && parseFloat(styles.opacity || '1') > 0;

        if (!isVisible) {
            this.chatSafeEndPadding = this.defaultChatSafeEndPadding;
            return;
        }

        const rect = goTopElement.getBoundingClientRect();
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
        const distanceFromRight = Math.max(0, viewportWidth - rect.right);
        this.chatSafeEndPadding = Math.ceil(distanceFromRight + rect.width + this.goTopSafeGap);
    }

    private async connectToSignalR(): Promise<void> {
        if (!this.content?.userContentRegistrationId) return;

        this.isSignalRConnected = null; // connecting

        try {
            await this.chatService.startConnection(
                this.content.userContentRegistrationId
            );
            this.subscribeToSignalRMessages();
            this.isSignalRConnected = true;
        } catch {
            this.isSignalRConnected = false;
        }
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
            }
        );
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

    public async loadInitialData(): Promise<void> {
        this.isInitialLoading = true;
        this.error = null;

        try {
            const essentialData = await firstValueFrom(
                forkJoin({
                    content: this.getContent().pipe(
                        catchError((err) => {
                            console.error('Error loading content:', err);
                            return of(undefined);
                        })
                    ),
                    navigation: this.contentService
                        .getNextPrevContent(this.contentId, this.programId,this.studentId )
                        .pipe(
                            catchError((err) => {
                                console.error('Error loading navigation:', err);
                                return of(undefined);
                            })
                        ),
                })
            );

            this.processContentData(essentialData.content);
            this.nextPreviewContent = essentialData.navigation;

            this.loading.chat = true;
            firstValueFrom(
                this.getChat().pipe(
                    catchError((err) => {
                        console.error('Error loading chat:', err);
                        return of(undefined);
                    })
                )
            )
                .then((chat) => {
                    this.messages = chat?.messages || [];
                    setTimeout(() => this.scrollToBottom(), 100);
                    this.loadReplySuggestions();
                })
                .catch((err) => {
                    console.error('Error loading chat:', err);
                    this.messages = [];
                })
                .finally(() => (this.loading.chat = false));
        } catch (err) {
            console.error('Critical error loading essential data:', err);
            this.error = 'حدث خطأ في تحميل المحتوى. يرجى إعادة المحاولة.';
        } finally {
            this.isInitialLoading = false;
            this.spinner.hide();
        }
    }

    private processContentData(content: ContentDetails | undefined): void {
        this.content = content || null;

        if (this.content?.contentUrl) {
            const embedHtml = this.buildEmbedHtml(
                this.content.contentUrl,
                this.content.contentType
            );
            this.safeContentHtml = this.sanitizer.bypassSecurityTrustHtml(embedHtml);

            // Cache PDF URL to prevent iframe refresh on change detection
            if (this.isPdf(this.content.contentUrl)) {
                this.safePdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.content.contentUrl);
            }
        }

        this.passedStudent = this.content?.isPassed || false;
        this.setAlertMessage();
    }

    private buildEmbedHtml(url: string, contentType: ContentType): string {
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

    useQuickReply(reply: string): void {
        this.previewReplyText = reply;
        this.showReplyPreviewModal = true;
    }

    confirmReply(): void {
        this.showReplyPreviewModal = false;
        this.newMessage = this.previewReplyText;
        this.sendMessage();
        this.previewReplyText = '';
    }

    cancelReply(): void {
        this.showReplyPreviewModal = false;
        this.previewReplyText = '';
    }

    startEditMessage(msg: Message): void {
        this.editingMessageId = msg.id ?? null;
        this.editingText = msg.textMessage;
    }

    cancelEdit(): void {
        this.editingMessageId = null;
        this.editingText = '';
    }

    confirmEdit(): void {
        if (!this.editingMessageId || !this.editingText.trim()) return;
        const chatId = this.editingMessageId;
        const newText = this.editingText.trim();
        this.contentService.editChatMessage(chatId, newText).subscribe({
            next: () => {
                const msg = this.messages?.find(m => m.id === chatId);
                if (msg) msg.textMessage = newText;
                this.cancelEdit();
            },
            error: () => {
                this.cancelEdit();
            }
        });
    }

    deleteMessage(msg: Message): void {
        if (!msg.id) return;
        this.isDeletingMessageId = msg.id;
        this.contentService.deleteChatMessage(msg.id).subscribe({
            next: () => {
                this.messages = (this.messages ?? []).filter(m => m.id !== msg.id);
                this.isDeletingMessageId = null;
            },
            error: () => {
                this.isDeletingMessageId = null;
            }
        });
    }

    sendMessage(): void {
        const trimmed = this.newMessage.trim();
        if (!trimmed || this.loading.sendingMessage) return;

        this.chatValidationError = '';
        this.loading.sendingMessage = true;
        const originalMessage = this.newMessage;
        this.newMessage = '';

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
        this.scrollToBottom();

        if (
            this.isSignalRConnected &&
            this.content?.userContentRegistrationId
        ) {
            try {
                this.chatService.sendMessage(
                    this.content.userContentRegistrationId,
                    trimmed,
                    this.contentId
                );

                this.loading.sendingMessage = false;
            } catch (error) {
                console.error('SignalR send message failed:', error);
                // Remove the optimistically added message
                if (this.messages) {
                    const idx = this.messages.indexOf(localMsg);
                    if (idx > -1) this.messages.splice(idx, 1);
                }
                this.newMessage = originalMessage;
                this.loading.sendingMessage = false;
                alert('فشل في إرسال الرسالة. يرجى المحاولة مرة أخرى.');
            }
        } else {
            this.sendMessageViaHttp(trimmed, originalMessage, localMsg);
        }
    }

    private sendMessageViaHttp(message: string, originalMessage: string, localMsg?: Message): void {
        const formData = new FormData();
        formData.append('ContentId', this.contentId.toString());
        formData.append('RegistrationId', (this.content?.userContentRegistrationId ?? 0).toString());
        formData.append('Comment', message);

        this.contentService
            .sendMessage(formData)
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => (this.loading.sendingMessage = false))
            )
            .subscribe({
                next: (response: PassResponse | undefined) => {
                    if (response?.nextContentId) {
                        if (response.nextContentId === -1) {
                            this.router.navigate(['/program-completed']);
                            return;
                        }
                        this.router.navigate([
                            '/content-details',
                            response.nextContentId,
                            this.studentId,
                            this.programId,
                        ]);
                        return;
                    }
                },
                error: (error) => {
                    console.error('Send message failed:', error);
                    if (localMsg && this.messages) {
                        const idx = this.messages.indexOf(localMsg);
                        if (idx > -1) this.messages.splice(idx, 1);
                    }
                    this.newMessage = originalMessage;
                    this.chatValidationError = error?.error?.Message || 'فشل في إرسال الرسالة. يرجى المحاولة مرة أخرى.';
                },
            });
    }

    private sendFileViaHttp(base64ForPreview: string, localMsg: Message, imageFile?: File, attachmentFile?: File, audioBlob?: Blob): void {
        const formData = new FormData();
        formData.append('ContentId', this.contentId.toString());
        formData.append('RegistrationId', (this.content?.userContentRegistrationId ?? 0).toString());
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

        this.contentService
            .sendMessage(formData)
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => (this.loading.sendingMessage = false))
            )
            .subscribe({
                next: (response: PassResponse | undefined) => {
                    if (response?.nextContentId) {
                        if (response.nextContentId === -1) {
                            this.router.navigate(['/program-completed']);
                            return;
                        }
                        this.router.navigate([
                            '/content-details',
                            response.nextContentId,
                            this.studentId,
                            this.programId,
                        ]);
                        return;
                    }
                },
                error: (error) => {
                    console.error('Send file failed:', error);
                    if (localMsg && this.messages) {
                        const idx = this.messages.indexOf(localMsg);
                        if (idx > -1) this.messages.splice(idx, 1);
                    }
                    this.chatValidationError = error?.error?.Message || 'فشل في إرسال الملف. يرجى المحاولة مرة أخرى.';
                },
            });
    }

    async passStudent(): Promise<void> {
        this.loading.navigation = true;

        try {
            await firstValueFrom(
                this.contentService.passStudent(this.contentId, this.studentId)
            );

            this.passedStudent = true;
            await this.loadInitialData();
            await this.disconnectSignalR();
            await this.connectToSignalR();
        } catch (error) {
            console.error('Error passing student:', error);
            alert('حدث خطأ أثناء تحديث حالة الطالب. يرجى المحاولة مرة أخرى.');
        } finally {
            this.loading.navigation = false;
        }
    }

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

    setAlertMessage(): void {
        switch (this.content?.contentPassingRequirement) {
            case ContentPassingRequirement.Comment:
                this.alertMessage = 'يجب على الطالب إضافة تعليق للنجاح';
                break;
            case ContentPassingRequirement.Exam:
                this.alertMessage = 'يجب على الطالب حل الأسئلة للنجاح';
                break;
            case ContentPassingRequirement.Manually:
                this.alertMessage = 'يمكنك تحديد نجاح الطالب يدوياً';
                break;
            case ContentPassingRequirement.AiExam:
                this.alertMessage = 'يجب على الطالب حل الأسئلة الذكية للنجاح';
                break;
            case ContentPassingRequirement.ConversationalEssay:
                this.alertMessage = 'يتم اجتياز الطالب عبر حوار تقييمي مع نظام CPS';
                break;
        }
    }

    getPercentage(result: number, total: number): number {
        if (!total || total === 0) return 0;
        return (result / total) * 100;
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

    getContent(): Observable<ContentDetails | undefined> {
        return this.contentService.getContent(this.contentId, this.studentId);
    }

    getChat(): Observable<ChatMetadata | undefined> {
        return this.contentService.getContentChat(
            this.contentId,
            this.studentId,
            this.programId
        );
    }

    // ─── File / Image Upload ──────────────────────────────────

    onFileSelected(event: Event, type: 'image' | 'file'): void {
        const input = event.target as HTMLInputElement;
        if (!input.files?.length) return;
        const file = input.files[0];
        this.chatValidationError = '';

        const reader = new FileReader();
        reader.onloadend = () => {
            const base64 = reader.result as string;
            this.loading.sendingMessage = true;

            const localMsg: Message = {
                textMessage: base64,
                userId: this.currentUserId,
                userName: '',
                messageDate: new Date(),
            };
            if (this.messages) {
                this.messages.push(localMsg);
            } else {
                this.messages = [localMsg];
            }
            this.scrollToBottom();

            this.sendFileViaHttp(base64, localMsg, type === 'image' ? file : undefined, type === 'file' ? file : undefined, undefined);
        };
        reader.readAsDataURL(file);
        input.value = '';
    }

    isImageMessage(text: string): boolean {
        return text?.startsWith('data:image/');
    }

    isFileMessage(text: string): boolean {
        return text?.startsWith('data:application/') || text?.startsWith('data:text/');
    }

    openImagePreview(src: string): void {
        window.open(src, '_blank');
    }

    // ─── Voice Recording ─────────────────────────────────────

    isAudioMessage(text: string): boolean {
        return text?.startsWith('data:audio/');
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

        this.mediaRecorder.onstop = () => {
            this.mediaRecorder?.stream.getTracks().forEach(track => track.stop());
            this.clearRecordingTimer();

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

            const localMsg: Message = {
                textMessage: base64Audio,
                userId: this.currentUserId,
                userName: '',
                messageDate: new Date(),
            };
            if (this.messages) {
                this.messages.push(localMsg);
            } else {
                this.messages = [localMsg];
            }
            this.scrollToBottom();

            this.sendFileViaHttp(base64Audio, localMsg, undefined, undefined, audioBlob);
        };
        reader.readAsDataURL(audioBlob);
    }

    private getSupportedMimeType(): string {
        const types = ['audio/webm', 'audio/ogg', 'audio/mp4'];
        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) return type;
        }
        return 'audio/webm';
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

    // ─── Quick Reply Suggestions ──────────────────────────────

    loadReplySuggestions(): void {
        if (this.isLoadingReplies || !this.messages?.length) return;

        // Get last student message
        const lastStudentMsg = [...(this.messages || [])]
            .reverse()
            .find(m => m.userId !== this.currentUserId && !this.isAudioMessage(m.textMessage));
        if (!lastStudentMsg) return;

        this.isLoadingReplies = true;
        this.contentService.generateReplySuggestions(this.contentId, lastStudentMsg.textMessage)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (suggestions) => {
                    this.quickReplies = suggestions || [];
                    this.isLoadingReplies = false;
                },
                error: () => {
                    this.quickReplies = [];
                    this.isLoadingReplies = false;
                },
            });
    }

    isPdf(url: string | undefined): boolean {
        if (!url) return false;
        return url.toLowerCase().endsWith('.pdf');
    }

    getSafePdfUrl(url: string): SafeResourceUrl {
        return this.sanitizer.bypassSecurityTrustResourceUrl(url);
    }
}