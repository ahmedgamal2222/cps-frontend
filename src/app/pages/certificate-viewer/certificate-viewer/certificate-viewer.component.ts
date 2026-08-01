import { Component, Input, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { SafeUrlPipe } from './safe-url.pipe';
import { ProgramsService } from '../../services/programs.service';

@Component({
  selector: 'app-certificate-viewer',
  standalone: true,
  imports: [CommonModule, SafeUrlPipe],
  templateUrl: './certificate-viewer.component.html',
  styleUrls: ['./certificate-viewer.component.scss']
})
export class CertificateViewerComponent implements OnInit {
  @Input() certificateUrl: string | null = null;
  @Input() certificateTitle: string = 'شهادة إتمام الدورة';

  constructor(private route: ActivatedRoute, private programsService: ProgramsService) {}

  ngOnInit(): void {
    // جلب programId من الرابط
    const programId = this.route.snapshot.paramMap.get('programId');
    if (programId) {
      this.programsService.getCertificateUrl(+programId).subscribe(url => {
        this.certificateUrl = url;
      });
    }
  }

  downloadCertificate() {
    if (this.certificateUrl) {
      const link = document.createElement('a');
      link.href = this.certificateUrl;
      link.download = 'certificate.pdf';
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  isPdf(url: string | null): boolean {
    if (!url) return false;
    return url.toLowerCase().endsWith('.pdf');
  }
}
