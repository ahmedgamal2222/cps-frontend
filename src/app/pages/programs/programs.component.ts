import { Component, OnInit } from '@angular/core';
import { ProgramsService } from '../../services/programs.service';
import { ProgramNumberResult } from '../../models/program/programs';
import { ActivatedRoute, Router } from '@angular/router';
import { InnerPageBannerComponent } from '../../common/inner-page-banner/inner-page-banner.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-programs',
    imports: [InnerPageBannerComponent, CommonModule, FormsModule],
    templateUrl: './programs.component.html',
    styleUrl: './programs.component.scss',
})
export class ProgramsComponent implements OnInit {
    skeletonArray: number[] = Array(3).fill(0);

    // Search by number
    programNumberInput: string = '';
    numberSearchResult: ProgramNumberResult[] | null = null;
    isSearchingByNumber: boolean = false;
    numberSearchError: string = '';
    hasSearchedByNumber: boolean = false;

    navigatingProgramId: number | null = null;

    constructor(
        private programService: ProgramsService,
        private route: ActivatedRoute,
        private router: Router
    ) {}

    ngOnInit(): void {
        this.route.queryParams.subscribe((params) => {
            const number = params['number'];
            if (number) {
                this.programNumberInput = number.toString().trim();
                this.searchByNumber();
            }
        });
    }

    searchByNumber() {
        const input = String(this.programNumberInput ?? '').trim();
        if (!/^\d{6}$/.test(input)) {
            this.numberSearchError = 'الرجاء إدخال رقم حقيبة مكوّن من 6 أرقام';
            return;
        }
        const num = parseInt(input, 10);

        this.isSearchingByNumber = true;
        this.numberSearchResult = null;
        this.numberSearchError = '';
        this.hasSearchedByNumber = true;

        this.programService.searchProgramByNumber(num).subscribe({
            next: (results) => {
                this.numberSearchResult = results;
                if (!results || results.length === 0) {
                    this.numberSearchError = 'لم يتم العثور على حقيبة بهذا الرقم';
                }
                this.isSearchingByNumber = false;
            },
            error: () => {
                this.numberSearchError = 'لم يتم العثور على حقيبة بهذا الرقم';
                this.numberSearchResult = [];
                this.isSearchingByNumber = false;
            },
        });
    }

    clearNumberSearch() {
        this.programNumberInput = '';
        this.numberSearchResult = null;
        this.numberSearchError = '';
        this.hasSearchedByNumber = false;
    }

    viewProgram(programId: number) {
        this.navigatingProgramId = programId;
        this.programService.getProgramDetails(programId).subscribe({
            next: (details) => {
                this.navigatingProgramId = null;
                if (details?.isRegistered) {
                    this.router.navigate(['/lecture-viewer', programId]);
                } else {
                    this.router.navigate(['/program-details', programId]);
                }
            },
            error: () => {
                this.navigatingProgramId = null;
                this.router.navigate(['/program-details', programId]);
            },
        });
    }
}