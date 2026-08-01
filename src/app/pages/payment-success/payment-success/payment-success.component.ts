import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'app-payment-success',
    standalone: true,
    imports: [CommonModule, RouterLink],
    template: `
        <div style="min-height:80vh; display:flex; align-items:center; justify-content:center; text-align:center; padding:2rem;">
            <div>
                <div style="font-size:4rem;">✅</div>
                <h1 style="margin:1rem 0; color:#22c55e;">تم الدفع بنجاح!</h1>
                <p style="color:#6b7280; margin-bottom:1.5rem;">
                    شكراً لك! تم معالجة دفعتك بنجاح.<br>
                    سيتم تفعيل اشتراكك خلال لحظات. يمكنك الآن متابعة التدريب.
                </p>
                <a routerLink="/my-programs"
                   style="display:inline-block; padding:0.75rem 2rem; background:#6366f1; color:#fff; border-radius:8px; text-decoration:none; font-weight:600;">
                    انتقل إلى برامجي
                </a>
            </div>
        </div>
    `,
})
export class PaymentSuccessComponent {}
