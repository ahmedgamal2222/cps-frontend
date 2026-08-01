import { Component, OnInit } from '@angular/core';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIf } from '@angular/common';
import { PdfGeneratorService } from '../../services/pdf-generator.service';

@Component({
    selector: 'app-program-completed',
    imports: [InnerPageBannerComponent, RouterLink, NgIf],
    templateUrl: './program-completed.component.html',
    styleUrl: './program-completed.component.scss',
})
export class ProgramCompletedComponent implements OnInit {
    isSuccess: boolean = false;
    courseName: string = '';
    certificateImageUrl: string | null = null;
    certificatePdfBytes: Uint8Array | null = null;

    constructor(
        private route: ActivatedRoute,
        private pdfService: PdfGeneratorService
    ) {}

    ngOnInit(): void {
        this.route.queryParamMap.subscribe((params) => {
            const status = params.get('status');
            this.isSuccess = status === 'true';
            this.courseName = params.get('courseName') || '';
        });

        // Get certificate from the service
        this.certificateImageUrl = this.pdfService.lastCertificateImageUrl;
        this.certificatePdfBytes = this.pdfService.lastCertificatePdfBytes;
    }

    downloadCertificate(): void {
        if (!this.certificatePdfBytes) return;

        const blob = new Blob([this.certificatePdfBytes.buffer as ArrayBuffer], {
            type: 'application/pdf',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `شهادة - ${this.courseName || 'البرنامج'}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}
