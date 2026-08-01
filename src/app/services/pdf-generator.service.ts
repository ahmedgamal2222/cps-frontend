import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { PDFDocument, rgb } from 'pdf-lib';
import { ProgramsService } from './programs.service';
import { firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';

@Injectable({
    providedIn: 'root',
})
export class PdfGeneratorService {
    // Store generated certificate for display on completion page
    lastCertificateImageUrl: string | null = null;
    lastCertificatePdfBytes: Uint8Array | null = null;

    constructor(
        private programService: ProgramsService,
        private router: Router,
        private toastr: ToastrService
    ) {}

    fireAndForgetGenerateCertificate(
        templateUrl: string,
        studentName: string,
        courseName: string,
        date: string,
        studentId: string,
        courseId: number,
        contentId: number,
        isInstructor: boolean
    ): Promise<void> {
        if (!isInstructor) {
            this.toastr.info(
                'تهانينا! لقد اجتزت البرنامج بنجاح 🎉',
                'يتم الآن تجهيز شهادتك، برجاء الانتظار...'
            );
        } else {
            this.toastr.info('يتم الآن تجهيز الشهادة، برجاء الانتظار...');
        }

        return this.generateCertificate(
            templateUrl,
            studentName,
            courseName,
            date,
            studentId,
            courseId,
            contentId
        )
            .catch((err) => {
                if (!isInstructor) {
                    this.router.navigate(['/program-completed'], {
                        queryParams: { status: false, courseName },
                    });
                }
            })
            .finally(() => {
                if (!isInstructor) {
                    this.router.navigate(['/program-completed'], {
                        queryParams: { status: true, courseName },
                    });
                }
                this.toastr.clear();
            });
    }

    /**
     * Generates a certificate, downloads it, and uploads it to backend
     */
    private async generateCertificate(
        templateUrl: string,
        studentName: string,
        courseName: string,
        date: string,
        studentId: string,
        courseId: number,
        contentId: number
    ): Promise<void> {
         ;

        // 1. Load the template as an image into a canvas
        const bgImage = await this.loadImage(templateUrl);

        const canvas = document.createElement('canvas');
        canvas.width = bgImage.width;
        canvas.height = bgImage.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Failed to get canvas context');

        // Draw background
        ctx.drawImage(bgImage, 0, 0, canvas.width, canvas.height);

        // 2. Load Tajawal fonts dynamically
        const fontRegular = new FontFace(
            'Tajawal',
            'url(/fonts/Tajawal-ExtraLight.ttf)'
        );
        await fontRegular.load();
        (document as any).fonts.add(fontRegular);

        // 3. Format date (dd/MM/yyyy) — use explicit day/month/year parts to avoid bidi reversal
        const d = new Date(date);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        // \u200E (LRM) forces the date number string to render LTR inside RTL canvas
        const formattedDate = `\u200E${day}/${month}/${year}\u200E`;        // 4. Text styling setup
        ctx.textAlign = 'center';
        ctx.direction = 'rtl';
        const centerX = canvas.width / 2;
        const baseY = canvas.height * 0.22;

        // --- Title: شهادة إتمام برنامج ---
        ctx.fillStyle = '#1a1a2e';
        ctx.font = 'bold 64px Tajawal';
        ctx.fillText('شهادة إتمام برنامج', centerX, baseY);

        // --- Program Name ---
        ctx.fillStyle = '#ff5d22';
        ctx.font = 'bold 52px Tajawal';
        const programNameY = baseY + 80;
        const programLines = this.wrapText(ctx, courseName, canvas.width - 500);
        programLines.forEach((line, i) => {
            ctx.fillText(line, centerX, programNameY + i * 65);
        });
        const afterProgramY = programNameY + programLines.length * 65 + 40;

        // --- يسرّنا منح هذه الشهادة إلى ---
        ctx.fillStyle = '#333333';
        ctx.font = '36px Tajawal';
        ctx.fillText('يسرّنا منح هذه الشهادة إلى', centerX, afterProgramY);

        // --- Student Name ---
        ctx.fillStyle = '#1a1a2e';
        ctx.font = 'bold 56px Tajawal';
        const nameY = afterProgramY + 80;
        ctx.fillText(studentName, centerX, nameY);

        // --- Decorative dots line ---
        ctx.fillStyle = '#cccccc';
        ctx.font = '32px Tajawal';
        ctx.fillText('........................................', centerX, nameY + 15);

        // --- Description lines ---
        ctx.fillStyle = '#444444';
        ctx.font = '32px Tajawal';
        const descY = nameY + 80;
        ctx.fillText('تقديرًا لإتمام جميع متطلبات البرنامج بنجاح،', centerX, descY);
        ctx.fillText('وما تم إظهاره من التزام وجدية في مسار التعلم والتطوير.', centerX, descY + 50);

        // --- Date ---
        ctx.fillStyle = '#555555';
        ctx.font = 'bold 34px Tajawal';
        const dateY = descY + 130;
        ctx.fillText(`التاريخ: ${formattedDate}`, centerX, dateY);

        // 7. Store certificate image for display
        this.lastCertificateImageUrl = canvas.toDataURL('image/png');

        // 7b. Convert canvas to PDF
        const pdfBytes = await this.canvasToPdf(canvas);

        // Store PDF bytes for download
        this.lastCertificatePdfBytes = new Uint8Array(pdfBytes);

        // 8. Send to backend
        await this.handleFinishingCourse(
            this.lastCertificatePdfBytes!,
            studentId,
            courseId,
            contentId
        );
    }

    /** Helper: wrap text into multiple lines */
    private wrapText(
        ctx: CanvasRenderingContext2D,
        text: string,
        maxWidth: number
    ): string[] {
        const words = text.split(' ');
        const lines: string[] = [];
        let currentLine = words[0];

        for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const width = ctx.measureText(currentLine + ' ' + word).width;
            if (width < maxWidth) {
                currentLine += ' ' + word;
            } else {
                lines.push(currentLine);
                currentLine = word;
            }
        }
        lines.push(currentLine);
        return lines;
    }

    /** Load image from URL */
    private loadImage(url: string): Promise<HTMLImageElement> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.src = url;
            img.onload = () => resolve(img);
            img.onerror = (err) => reject(err);
        });
    }

    /** Convert Canvas to PDF bytes */
    private async canvasToPdf(canvas: HTMLCanvasElement): Promise<Uint8Array> {
        const pdfDoc = await PDFDocument.create();
        const page = pdfDoc.addPage([canvas.width, canvas.height]);

        const imageData = canvas.toDataURL('image/png');
        const base64Data = imageData.split(',')[1];
        const byteArray = Uint8Array.from(atob(base64Data), (c) =>
            c.charCodeAt(0)
        );

        const pngImage = await pdfDoc.embedPng(byteArray);
        page.drawImage(pngImage, {
            x: 0,
            y: 0,
            width: canvas.width,
            height: canvas.height,
        });

        return await pdfDoc.save();
    }

    /** Send the certificate to backend for upload and marking student as passed */
    private async handleFinishingCourse(
        pdfBytes: Uint8Array,
        studentId: string,
        courseId: number,
        contentId: number
    ): Promise<boolean> {
         ;
        const formData = new FormData();
        formData.append(
            'certificate',
            new Blob([pdfBytes.buffer as ArrayBuffer], {
                type: 'application/pdf',
            }),
            'certificate.pdf'
        );

        formData.append('courseId', courseId.toString());
        formData.append('contentId', contentId.toString());
        formData.append('userId', studentId.toString());
        let maxRetries = 3;

        for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
            try {
                await firstValueFrom(
                    this.programService.finishProgram(formData)
                );
                return true;
            } catch (error) {
                if (attempt > maxRetries) {
                    return false;
                }
                // Optional: delay between retries
                await new Promise((res) => setTimeout(res, 1000));
            }
        }

        return false;
    }
}
