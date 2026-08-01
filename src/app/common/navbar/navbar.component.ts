import { CommonModule, NgClass, NgIf } from '@angular/common';
import {
    AfterViewInit,
    Component,
    HostListener,
    input,
    Input,
    OnDestroy,
    OnInit,
    signal,
    WritableSignal,
} from '@angular/core';
import {
    Router,
    RouterLink,
    RouterLinkActive,
    RouterModule,
} from '@angular/router';
import { AuthService } from '../../services/authr/auth.service';
import { currentUser } from '../../constants/apiConstants';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { interval, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import {
    Notification,
    NotificationType,
} from '../../models/Notification/Notification';
import { NotificationsService } from '../../services/notifications.service';
import { ProgramsService } from '../../services/programs.service';

@Component({
    selector: 'app-navbar',
    imports: [
        RouterLink,
        NgClass,
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        NgIf,
        // NgxSpinnerModule
    ],
    templateUrl: './navbar.component.html',
    styleUrl: './navbar.component.scss',
})
export class NavbarComponent implements OnInit, OnDestroy {
    currentUser: currentUser | null = null;
    searchText: string = '';
    isLoggedIn: boolean | null = null;
    isLoggingOut: boolean = false;
    hasSubscriptions: boolean = false;
    hasCertificates: boolean = false;

    notifications: Notification[] = [];
    showNotifications = false;
    unreadCount: WritableSignal<number> = signal(0);
    // Input that sets the signal
    @Input()
    set unreadCountInput(value: number) {
        this.unreadCount.set(value);
    }
    loadingNotifications = false;

    // Profile dropdown state
    showProfileDropdown = false;

    private destroy$ = new Subject<void>();
    private previousUnreadCount = -1;

    constructor(
        private authService: AuthService,
        private router: Router,
        private notificationService: NotificationsService,
        private programsService: ProgramsService
    ) {
        this.authService.currentUser.subscribe((user) => {
            this.currentUser = user || null;
        });

        this.authService.isLoggedIn.subscribe((isLoggedIn) => {
            this.isLoggedIn = isLoggedIn;
            if (isLoggedIn !== null) {
                this.isLoggingOut = false;
            }
            if (isLoggedIn === true) {
                this.checkSubscriptions();
                this.checkCertificates();
            } else if (!isLoggedIn) {
                this.hasSubscriptions = false;
                this.hasCertificates = false;
            }
        });

        // إعادة فحص الاشتراكات فورًا عند تفعيل اشتراك جديد
        this.programsService.subscriptionChanged$
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => {
                this.checkSubscriptions();
                this.checkCertificates();
            });
    }

    ngOnInit(): void {
        if (this.isLoggedIn) {
            this.loadNotificationsAndCheckSound();
            this.startNotificationPolling();
        }
    }

    private loadNotificationsAndCheckSound(): void {
        this.loadNotifications();
        this.notificationService.loadNotificationsCount().subscribe({
            next: (count: number | undefined) => {
                const c = count ?? 0;
                if (c > 0) {
                    this.playNotificationSound();
                }
                this.previousUnreadCount = c;
                this.unreadCount.set(c);
            }
        });
    }

    private startNotificationPolling(): void {
        interval(30000).pipe(takeUntil(this.destroy$)).subscribe(() => {
            if (this.isLoggedIn) {
                this.notificationService.loadNotificationsCount().subscribe({
                    next: (count: number | undefined) => {
                        const c = count ?? 0;
                        if (c > this.previousUnreadCount && this.previousUnreadCount >= 0) {
                            this.playNotificationSound();
                        }
                        this.previousUnreadCount = c;
                        this.unreadCount.set(c);
                    }
                });
            }
        });
    }

    private playNotificationSound(): void {
        if (typeof window === 'undefined') return;
        try {
            const ctx = new AudioContext();
            const oscillator = ctx.createOscillator();
            const gain = ctx.createGain();
            oscillator.connect(gain);
            gain.connect(ctx.destination);
            oscillator.frequency.value = 830;
            oscillator.type = 'sine';
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.3);
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.frequency.value = 1050;
            osc2.type = 'sine';
            gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.2);
            gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
            osc2.start(ctx.currentTime + 0.2);
            osc2.stop(ctx.currentTime + 0.5);
            setTimeout(() => ctx.close(), 1000);
        } catch (e) {}
    }

    private checkSubscriptions(): void {
        this.programsService.getStudentPrograms().subscribe({
            next: (programs) => {
                this.hasSubscriptions = (programs?.length ?? 0) > 0;
            },
            error: () => {
                this.hasSubscriptions = false;
            },
        });
    }

    private checkCertificates(): void {
        const userId = this.currentUser?.id;
        if (!userId) return;
        this.authService.getUserCourses(userId).subscribe({
            next: (courses) => {
                this.hasCertificates = (courses ?? []).some(c => c.certificateUrl);
            },
            error: () => {
                this.hasCertificates = false;
            },
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    // Profile dropdown methods
    toggleProfileDropdown(): void {
        this.showProfileDropdown = !this.showProfileDropdown;
        // Close notifications dropdown if open
        if (this.showProfileDropdown) {
            this.showNotifications = false;
        }
    }

    closeProfileDropdown(): void {
        this.showProfileDropdown = false;
    }

    // Notification methods
    toggleNotifications(): void {
        this.showNotifications = !this.showNotifications;
        // Close profile dropdown if open
        if (this.showNotifications) {
        }

        if (this.showNotifications) {
            this.showProfileDropdown = false;
            this.loadNotifications();
        }
    }
    loadNotifications(): void {
        this.loadingNotifications = true;
        this.notificationService.loadNotifications(1, 20).subscribe({
            next: (notification: Notification[] | undefined) => {
                const all = notification || [];
                console.log('Raw notifications from API:', JSON.stringify(all.slice(0, 3)));
                const seen = new Set<string>();
                this.notifications = all.filter(n => {
                    if (seen.has(n.id)) return false;
                    seen.add(n.id);
                    return true;
                });
                const unread = this.notifications.filter(n => !n.isRead).length;
                this.unreadCount.set(unread);
                this.previousUnreadCount = unread;
                this.loadingNotifications = false;
            },
            error: (error) => {
                console.error('Error loading notifications:', error);
                this.loadingNotifications = false;
            },
        });
    }

    closeNotifications(): void {
        this.showNotifications = false;
    }

    handleNotificationClick(notification: Notification): void {
        if (!notification.isRead) {
            notification.isRead = true;
            this.unreadCount.update(count => Math.max(0, count - 1));

            console.log('Marking notification as read, id:', notification.id);
            this.notificationService
                .markNotificationsAsRead(notification.id)
                .subscribe({
                    next: (res) => {
                        console.log('Mark as read response:', res);
                    },
                    error: (err) => {
                        notification.isRead = false;
                        this.unreadCount.update(count => count + 1);
                        console.error('Failed to mark notification as read:', err);
                    },
                });
        }

        // ✅ Handle navigation
        if (notification.url) {
            this.router.navigateByUrl('/' + notification.url.replace(/^\//, ''));
        }

        // ✅ Close dropdown after click
        this.closeNotifications();
    }

    markAllAsRead(): void {
        this.notifications.forEach((notification) => {
            notification.isRead = true;
        });

        // API call to mark all as read
        // this.notificationService.markAllAsRead().subscribe({
        //     next: () => {
        //         // Handle success
        //     },
        //     error: (error) => {
        //         console.error('Error marking all notifications as read:', error);
        //     }
        // });
    }

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: Event): void {
        const target = event.target as HTMLElement;
        const notificationWrapper = target.closest('.notification-wrapper');
        const profileWrapper = target.closest('.profile-dropdown-wrapper');

        // Close notifications dropdown if clicked outside
        if (!notificationWrapper && this.showNotifications) {
            this.closeNotifications();
        }

        // Close profile dropdown if clicked outside
        if (!profileWrapper && this.showProfileDropdown) {
            this.closeProfileDropdown();
        }
    }

    // Responsive Menu Trigger
    classApplied = false;
    toggleClass(): void {
        this.classApplied = !this.classApplied;
    }

    get isCoach(): boolean {
        return this.currentUser?.roles.includes('Coach') ?? false;
    }

    get isMentor(): boolean {
        return this.currentUser?.roles.includes('Mentor') ?? false;
    }

    get isAdmin(): boolean {
        return this.currentUser?.roles.includes('Admin') ?? false;
    }

    /** Count of visible nav items — used to apply compact style when ≥ 5 */
    get navItemCount(): number {
        let count = 0;
        if (this.isAdmin) count++;                                    // لوحة التحكم
        if (this.isCoach || this.isMentor || this.isAdmin) count++;   // برامجي
        if (this.isLoggedIn && this.hasSubscriptions) count++;        // اشتراكاتي
        if (this.isLoggedIn && this.hasCertificates) count++;         // شهاداتي
        if (this.isCoach || this.isMentor || this.isAdmin) count++;   // استماراتي
        return count;
    }

    logout(): void {
        if (this.isLoggingOut) return;

        this.isLoggingOut = true;
        this.closeProfileDropdown(); // Close dropdown when logging out
        this.authService.logout();

        setTimeout(() => {
            this.isLoggingOut = false;
        }, 5000);
        this.notifications = [];
        // change unreadcount to 0
        this.unreadCount.set(0);
    }

    search(): void {
        const trimmed = this.searchText?.trim();
        if (!trimmed) return;
        this.router.navigate(['/programs'], {
            queryParams: { number: trimmed },
        });
        this.searchText = '';
    }

    // Navbar Sticky
    isSticky: boolean = false;
    @HostListener('window:scroll', ['$event'])
    checkScroll(): void {
        const scrollPosition =
            window.scrollY ||
            document.documentElement.scrollTop ||
            document.body.scrollTop ||
            0;
        if (scrollPosition >= 50) {
            this.isSticky = true;
        } else {
            this.isSticky = false;
        }
    }

    // Responsive Navbar Accordion
    openSectionIndex: number = -1;
    openSectionIndex2: number = -1;
    openSectionIndex3: number = -1;

    toggleSection(index: number): void {
        if (this.openSectionIndex === index) {
            this.openSectionIndex = -1;
        } else {
            this.openSectionIndex = index;
        }
    }

    toggleSection2(index: number): void {
        if (this.openSectionIndex2 === index) {
            this.openSectionIndex2 = -1;
        } else {
            this.openSectionIndex2 = index;
        }
    }

    toggleSection3(index: number): void {
        if (this.openSectionIndex3 === index) {
            this.openSectionIndex3 = -1;
        } else {
            this.openSectionIndex3 = index;
        }
    }

    isSectionOpen(index: number): boolean {
        return this.openSectionIndex === index;
    }

    isSectionOpen2(index: number): boolean {
        return this.openSectionIndex2 === index;
    }

    isSectionOpen3(index: number): boolean {
        return this.openSectionIndex3 === index;
    }
}
