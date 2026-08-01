import { Directive, ElementRef, OnDestroy, OnInit } from '@angular/core';

/**
 * VideoAutoPauseDirective
 * ────────────────────────
 * يُطبَّق على <iframe> يحتوي فيديو YouTube أو Vimeo.
 * عندما يخرج الـ iframe عن نطاق الرؤية (أقل من 25%) يُرسَل أمر إيقاف (pause)
 * حتى لا يستمر الصوت وأنت بعيد عن الفيديو.
 */
@Directive({
    selector: '[videoAutoPause]',
    standalone: true,
})
export class VideoAutoPauseDirective implements OnInit, OnDestroy {
    private observer: IntersectionObserver | null = null;

    constructor(private el: ElementRef<HTMLIFrameElement>) {}

    ngOnInit(): void {
        this.observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) {
                        this.pause();
                    }
                });
            },
            { threshold: 0.25 }
        );
        this.observer.observe(this.el.nativeElement);
    }

    private pause(): void {
        const win = this.el.nativeElement.contentWindow;
        if (!win) return;

        try {
            // YouTube IFrame API
            win.postMessage(
                JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }),
                '*'
            );

            // Vimeo Player API
            win.postMessage(
                JSON.stringify({ method: 'pause' }),
                '*'
            );
        } catch (e) {
            // Silently ignore cross-origin or API errors
        }
    }

    ngOnDestroy(): void {
        this.observer?.disconnect();
    }
}
