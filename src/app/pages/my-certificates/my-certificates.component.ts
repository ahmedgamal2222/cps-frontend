import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/authr/auth.service';
import { ProgramsService } from '../../services/programs.service';
import { UserCourses } from '../../models/auth/auth';

@Component({
  selector: 'app-my-certificates',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './my-certificates.component.html',
  styleUrls: ['./my-certificates.component.scss'],
})
export class MyCertificatesComponent implements OnInit {
  completedCourses: UserCourses[] = [];
  isLoading = true;
  downloadingIds = new Set<string>();

  constructor(
    private authService: AuthService,
    private programsService: ProgramsService
  ) {}

  ngOnInit(): void {
    const userId = this.authService.getCurrentUser()?.id;
    if (!userId) {
      this.isLoading = false;
      return;
    }

    this.authService.getUserCourses(userId).subscribe({
      next: (courses) => {
        this.completedCourses = (courses ?? []).filter(
          (c) => c.status === 'completed'
        );
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  downloadCertificate(course: UserCourses): void {
    const programId = parseInt(course.id, 10);
    this.downloadingIds.add(course.id);
    this.programsService.getStudentCertificate(programId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `شهادة-${course.title}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        this.downloadingIds.delete(course.id);
      },
      error: () => {
        this.downloadingIds.delete(course.id);
      },
    });
  }

  isDownloading(id: string): boolean {
    return this.downloadingIds.has(id);
  }
}
