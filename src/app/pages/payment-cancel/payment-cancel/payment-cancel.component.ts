import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-payment-cancel',
    standalone: true,
    imports: [CommonModule, RouterLink],
    template: `
        <div style="min-height:80vh; display:flex; align-items:center; justify-content:center; text-align:center; padding:2rem;">
            <div>
                <div style="font-size:4rem;">❌</div>
                <h1 style="margin:1rem 0; color:#ef4444;">تم إلغاء الدفع</h1>
                <p style="color:#6b7280; margin-bottom:1.5rem;">
                    لم يتم إتمام عملية الدفع.<br>
                    يمكنك المحاولة مرة أخرى في أي وقت.
                </p>
                <a routerLink="/programs"
                   style="display:inline-block; padding:0.75rem 2rem; background:#6366f1; color:#fff; border-radius:8px; text-decoration:none; font-weight:600;">
                    العودة إلى البرامج
                </a>
            </div>
        </div>
    `,
})
export class PaymentCancelComponent {}
