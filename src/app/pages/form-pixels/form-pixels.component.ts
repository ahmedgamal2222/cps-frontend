import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { AttachedPixelService, AttachedPixel, CreatePixelRequest } from '../../services/attached-pixel.service';

@Component({
  selector: 'app-form-pixels',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './form-pixels.component.html',
  styleUrls: ['./form-pixels.component.scss']
})
export class FormPixelsComponent implements OnInit {
  formId: number = 0;
  pixels: AttachedPixel[] = [];
  loading = false;
  submitting = false;
  editingId: number | null = null;

  pixelTypes = [
    { value: 'Facebook', label: '📘 Facebook Pixel' },
    { value: 'LinkedIn', label: '🔵 LinkedIn Insight Tag' },
    { value: 'Twitter', label: '🐦 Twitter Pixel (X)' },
    { value: 'Google', label: '🔍 Google Analytics' },
    { value: 'Custom', label: '⚙️ Custom Pixel' }
  ];

  newPixel: CreatePixelRequest = {
    pixelType: 'Facebook',
    displayName: '',
    pixelCode: '',
    isActive: true,
    notes: ''
  };

  editPixel: Partial<CreatePixelRequest> = {};

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private pixelService: AttachedPixelService,
    private toastr: ToastrService
  ) {}

  ngOnInit() {
    this.formId = Number(this.route.snapshot.paramMap.get('formId'));
    if (this.formId) {
      this.loadPixels();
    } else {
      this.toastr.error('معرف الاستمارة غير موجود');
      this.router.navigate(['/my-forms']);
    }
  }

  loadPixels() {
    this.loading = true;
    this.pixelService.getFormPixels(this.formId).subscribe({
      next: (res) => {
        this.loading = false;
        this.pixels = res.pixels || [];
      },
      error: (err) => {
        this.loading = false;
        this.toastr.error('تعذر تحميل البيكسل');
      }
    });
  }

  createPixel() {
    if (!this.newPixel.pixelType.trim() || !this.newPixel.pixelCode.trim()) {
      this.toastr.warning('نوع البيكسل والكود مطلوبان');
      return;
    }

    this.submitting = true;
    this.pixelService.createPixel(this.formId, this.newPixel).subscribe({
      next: (res) => {
        this.submitting = false;
        this.toastr.success('✅ تم إضافة البيكسل بنجاح');
        this.newPixel = { pixelType: 'Facebook', displayName: '', pixelCode: '', isActive: true, notes: '' };
        this.loadPixels();
      },
      error: (err) => {
        this.submitting = false;
        this.toastr.error(err?.error?.message || 'فشل إضافة البيكسل');
      }
    });
  }

  startEdit(pixel: AttachedPixel) {
    this.editingId = pixel.id;
    this.editPixel = {
      pixelType: pixel.pixelType,
      displayName: pixel.displayName,
      pixelCode: pixel.pixelCode,
      isActive: pixel.isActive,
      notes: pixel.notes
    };
  }

  cancelEdit() {
    this.editingId = null;
    this.editPixel = {};
  }

  updatePixel(pixelId: number) {
    if (!this.editPixel.pixelCode?.trim()) {
      this.toastr.warning('كود البيكسل مطلوب');
      return;
    }

    this.submitting = true;
    this.pixelService.updatePixel(this.formId, pixelId, this.editPixel).subscribe({
      next: () => {
        this.submitting = false;
        this.toastr.success('✅ تم تحديث البيكسل');
        this.editingId = null;
        this.editPixel = {};
        this.loadPixels();
      },
      error: (err) => {
        this.submitting = false;
        this.toastr.error(err?.error?.message || 'فشل تحديث البيكسل');
      }
    });
  }

  deletePixel(pixelId: number) {
    if (!confirm('هل تريد حذف هذا البيكسل؟')) return;

    this.pixelService.deletePixel(this.formId, pixelId).subscribe({
      next: () => {
        this.toastr.success('✅ تم حذف البيكسل');
        this.loadPixels();
      },
      error: (err) => {
        this.toastr.error(err?.error?.message || 'فشل حذف البيكسل');
      }
    });
  }

  togglePixel(pixelId: number) {
    this.pixelService.togglePixel(this.formId, pixelId).subscribe({
      next: () => {
        this.toastr.success('✅ تم تحديث حالة البيكسل');
        this.loadPixels();
      },
      error: (err) => {
        this.toastr.error('فشل تحديث حالة البيكسل');
      }
    });
  }

  copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).then(() => {
      this.toastr.success('✅ تم النسخ');
    });
  }

  getPixelTypeLabel(type: string): string {
    return this.pixelTypes.find(p => p.value === type)?.label || type;
  }
}
