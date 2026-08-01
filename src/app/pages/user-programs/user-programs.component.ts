import { Component, OnInit } from '@angular/core';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProgramCard } from '../../models/program/programs';
import { ProgramsService } from '../../services/programs.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-user-programs',
  imports: [CommonModule, RouterLink, InnerPageBannerComponent, NgxSpinnerModule],
  templateUrl: './user-programs.component.html',
  styleUrls: ['./user-programs.component.scss']
})
export class UserProgramsComponent implements OnInit {
  programs: ProgramCard[] | null = null;

  constructor(
    private programService: ProgramsService,
    private route: ActivatedRoute,
    private ngxxSpinner: NgxSpinnerService
  ) {}

  ngOnInit(): void {
    this.getPrograms();
  }

  getPrograms() {
    this.programService.getStudentPrograms().subscribe({
      next: (response: ProgramCard[] | undefined) => {
        this.programs = response || null;
        if (this.programs) {
          this.programs.forEach(program => {
            console.log(`برنامج: ${program.title} | roles:`, program.roles);
          });
        }
      },
      error: (error) => {},
    });
  }

  isCoach(program: ProgramCard): boolean {
    return Array.isArray(program.roles) && program.roles.includes('Coach');
  }

  promoteToCoach(program: ProgramCard) {
    if (!confirm(`هل أنت متأكد من ترقية البرنامج "${program.title}" إلى مدرب؟`)) return;
    this.ngxxSpinner.show();
    this.programService.changeUserRole(program.id, 'Coach').subscribe({
      next: (res: any) => {
        this.ngxxSpinner.hide();
        if (res?.isSuccess === false) {
          alert(res?.message || 'فشل في الترقية.');
          return;
        }
        this.getPrograms();
        alert(res?.message || 'تمت الترقية بنجاح');
      },
      error: (err) => {
        this.ngxxSpinner.hide();
        alert('فشل في الترقية. حاول مرة أخرى.');
        console.error('Error promoting program:', err);
      },
    });
  }

  demoteToMember(program: ProgramCard) {
    if (!confirm(`هل أنت متأكد من إلغاء ترقية البرنامج "${program.title}" إلى عضو؟`)) return;
    this.ngxxSpinner.show();
    this.programService.changeUserRole(program.id, 'Member').subscribe({
      next: (res: any) => {
        this.ngxxSpinner.hide();
        this.getPrograms();
        alert(res?.message || 'تم إلغاء الترقية بنجاح');
      },
      error: (err) => {
        this.ngxxSpinner.hide();
        alert('فشل في إلغاء الترقية. حاول مرة أخرى.');
        console.error('Error demoting program:', err);
      },
    });
  }

  isTrialExpired(trialExpiresAt: string): boolean {
    return new Date(trialExpiresAt) < new Date();
  }

  getRemainingDays(trialExpiresAt: string): number {
    const diff = new Date(trialExpiresAt).getTime() - new Date().getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  onUnsubscribe(program: ProgramCard) {
    if (!program || typeof program.id !== 'number' || isNaN(program.id) || program.id <= 0) {
      console.error('بيانات البرنامج غير صالحة:', program);
      alert('حدث خطأ: بيانات البرنامج غير صالحة لإلغاء الاشتراك.');
      return;
    }

    if (!confirm(`هل أنت متأكد أنك تريد إلغاء الاشتراك في البرنامج "${program.title}"؟`)) return;

    this.ngxxSpinner.show();
    this.programService.unsubscribeFromProgram(program.id).subscribe({
      next: () => {
        this.ngxxSpinner.hide();
        this.getPrograms();
        alert('تم إلغاء الاشتراك بنجاح.');
      },
      error: (err) => {
        this.ngxxSpinner.hide();
        alert('حدث خطأ أثناء إلغاء الاشتراك. حاول مرة أخرى.');
        console.error(err);
      }
    });
  }
}