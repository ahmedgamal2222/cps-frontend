import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import {
  AdminSubscriptionDto,
  AdminSubscriptionService,
  ActivateSubscriptionRequest,
} from '../../services/admin-subscription.service';

@Component({
  selector: 'app-admin-subscriptions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-subscriptions.component.html',
  styleUrls: ['./admin-subscriptions.component.scss'],
})
export class AdminSubscriptionsComponent implements OnInit {
  items: AdminSubscriptionDto[] = [];
  loading = false;
  actionLoading: Set<string> = new Set();
  selectedStatus = '';
  searchQuery = '';

  form: ActivateSubscriptionRequest = {
    userId: '',
    programId: 0,
    durationDays: 30,
    notes: '',
  };

  renewalOptions = [
    { days: 7, label: 'أسبوع واحد' },
    { days: 30, label: 'شهر واحد' },
    { days: 90, label: '3 أشهر' },
    { days: 180, label: '6 أشهر' },
    { days: 365, label: 'سنة واحدة' },
  ];

  constructor(
    private service: AdminSubscriptionService,
    private toastr: ToastrService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.service.list({ 
      page: 1, 
      pageSize: 200,
      status: this.selectedStatus as any || undefined 
    }).subscribe({
      next: (res) => {
        this.loading = false;
        this.items = res?.items ?? [];
      },
      error: (err) => {
        this.loading = false;
        this.toastr.error(err?.error?.message || 'تعذر تحميل الاشتراكات');
      },
    });
  }

  create() {
    if (!this.form.userId.trim() || !this.form.programId) {
      this.toastr.warning('UserId و ProgramId مطلوبان');
      return;
    }

    this.actionLoading.add('create');
    this.service.create(this.form).subscribe({
      next: () => {
        this.toastr.success('✅ تم تفعيل الاشتراك بنجاح');
        this.form = { userId: '', programId: 0, durationDays: 30, notes: '' };
        this.actionLoading.delete('create');
        this.load();
      },
      error: (err) => {
        this.actionLoading.delete('create');
        this.toastr.error(err?.error?.message || 'فشل التفعيل');
      },
    });
  }

  renew(id: string, days: number) {
    if (!confirm(`تجديد الاشتراك لمدة ${days} يوم؟`)) return;
    
    this.actionLoading.add(id);
    this.service.renew(id, days).subscribe({
      next: () => {
        this.toastr.success(`✅ تم التجديد ${days} يوم`);
        this.actionLoading.delete(id);
        this.load();
      },
      error: (err) => {
        this.actionLoading.delete(id);
        this.toastr.error(err?.error?.message || 'فشل التجديد');
      },
    });
  }

  makePermanent(id: string) {
    if (!confirm('جعل الاشتراك دائماً بدون تاريخ انتهاء؟')) return;
    
    this.actionLoading.add(id);
    this.service.makePermanent(id).subscribe({
      next: () => {
        this.toastr.success('✅ تم جعل الاشتراك دائماً');
        this.actionLoading.delete(id);
        this.load();
      },
      error: (err) => {
        this.actionLoading.delete(id);
        this.toastr.error(err?.error?.message || 'فشل التحديث');
      },
    });
  }

  cancel(id: string) {
    if (!confirm('إلغاء هذا الاشتراك؟')) return;
    this.actionLoading.add(id);
    this.service.cancel(id).subscribe({
      next: () => {
        this.toastr.success('✅ تم إلغاء الاشتراك');
        this.actionLoading.delete(id);
        this.load();
      },
      error: (err) => {
        this.actionLoading.delete(id);
        this.toastr.error(err?.error?.message || 'فشل الإلغاء');
      },
    });
  }

  remove(id: string) {
    if (!confirm('حذف الاشتراك نهائياً؟ هذا لا يمكن التراجع عنه')) return;
    this.actionLoading.add(id);
    this.service.delete(id).subscribe({
      next: () => {
        this.toastr.success('✅ تم حذف الاشتراك');
        this.actionLoading.delete(id);
        this.load();
      },
      error: (err) => {
        this.actionLoading.delete(id);
        this.toastr.error(err?.error?.message || 'فشل الحذف');
      },
    });
  }

  getDaysRemaining(expiresAt: string | null | undefined): number | null {
    if (!expiresAt) return null;
    const expiry = new Date(expiresAt);
    const now = new Date();
    const diffMs = expiry.getTime() - now.getTime();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  }

  getStatusClass(item: AdminSubscriptionDto): string {
    if (item.status === 'active') return 'status-active';
    if (item.status === 'expired') return 'status-expired';
    if (item.status === 'cancelled') return 'status-cancelled';
    return '';
  }

  isLoading(id: string): boolean {
    return this.actionLoading.has(id);
  }

  filteredItems(): AdminSubscriptionDto[] {
    return this.items.filter(item => {
      const matchSearch = 
        item.userName.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.userEmail?.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.programTitle.toLowerCase().includes(this.searchQuery.toLowerCase());
      return matchSearch;
    });
  }
}
