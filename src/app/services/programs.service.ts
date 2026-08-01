    /**
     * Fetches the certificate template URL for a given programId
     */
  
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment.development';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
    ProgramDetailsForUpdate,
    ProgramCard,
    ProgramDetails,
    ProgramQuery,
    ProgramNumberResult,
    Section,
    StudentNotificationResponse,
    CourseStats,
    PlatformStats,
    CoachingProgramStatus,
    ProgramCertificateDetails,
    VerifyProofResponse,
    CoachSubscriptionStatus,
    MentorApprovalRequest,ProgramCertificateInfo
} from '../models/program/programs';
import { API_CONSTANTS, Result } from '../constants/apiConstants';
import { map, Observable, Subject } from 'rxjs';
import {
    ContentSubscribers,
    GetStudentsWithLevelResponse,
} from '../models/content/content';

@Injectable({
    providedIn: 'root',
})
export class ProgramsService {
    private _subscriptionChanged$ = new Subject<void>();
    /** يُصدر عند تغيّر حالة الاشتراك (تفعيل جديد) لتحديث الناف بار فورًا */
    subscriptionChanged$ = this._subscriptionChanged$.asObservable();
    notifySubscriptionChanged(): void {
        this._subscriptionChanged$.next();
    }

        /**
         * يغير دور المستخدم في البرنامج (تحتاج endpoint مناسب في الـ backend)
         */
        changeUserRole(programId: number, role: string) {
            // عدّل الرابط حسب ما هو متاح في الـ backend
            return this.http.post<Result<any>>(
                `${this.baseUrl}/CoachingProgram/change-user-role`,
                { programId, role }
            );
        }
    baseUrl = environment.API_URL;
    constructor(private http: HttpClient) {}

    createStripeCheckout(programId: number, couponCode?: string | null) {
        const body: any = { programId };
        if (couponCode && couponCode.trim()) body.couponCode = couponCode.trim();
        return this.http
            .post<{ checkoutUrl: string; discountPercentage?: number; finalPrice?: number; originalPrice?: number }>(
                this.baseUrl + API_CONSTANTS.STRIPE.CREATE_CHECKOUT,
                body
            );
    }

    registerInProgram(programId: number) {
        return this.http
            .post<Result<number>>(
                this.baseUrl +
                    API_CONSTANTS.PROGRAM.REGISTER_IN_PROGRAM +
                    programId,
                null
            )
            .pipe(map((response) => response.data));
    }

    searchProgramByNumber(number: number) {
        let params = new HttpParams().set('number', number.toString());
        return this.http
            .get<ProgramNumberResult[]>(
                this.baseUrl + API_CONSTANTS.PROGRAM.SEARCH_PROGRAM_BY_NUMBER,
                { params }
            );
    } getStudentCertificate(programId: number): Observable<Blob> {
  return this.http.get(
     this.baseUrl + 'CoachingProgram/student-certificate/' + programId,
     { responseType: 'blob' }
   );
 }
    getPrograms(query: ProgramQuery) {
        let params = new HttpParams();
        if (query.title) params = params.set('title', query.title);
        if (query.index) params = params.set('index', query.index.toString());
        if (query.pageSize)
            params = params.set('pageSize', query.pageSize.toString());

        return this.http
            .get<Result<ProgramCard[]>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.GET_ALL_PROGRAMS,
                { params: params }
            )
            .pipe(map((response) => response.data));
    }
    updateStatus(programId: number, status: CoachingProgramStatus) {
        return this.http
            .put<Result<any>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.UPDATE_PROGRAM_STATUS,
                {
                    programId: programId,
                    status: status,
                }
            )
            .pipe(map((response) => response.data));
    }

    deleteProgram(programId: number) {
        return this.http
            .delete<Result<any>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.DELETE_PROGRAM + programId
            );
    }
getCoachNote(programId: number, studentId: string): Observable<string> {
    return this.http.get<Result<{ note: string }>>(`${this.baseUrl}CoachingProgram/notes/${programId}/${studentId}`)
        .pipe(map(res => res.data?.note || ''));
}
getProgramsWithCertificateStatus(): Observable<any[]> {
  return this.http.get<any[]>(`${this.baseUrl}CoachingProgram/certificate-status`);
}

approveCertificateTemplate(programId: number): Observable<any> {
  return this.http.post(`${this.baseUrl}CoachingProgram/certificate-templates/${programId}/approve`, {});
}

rejectCertificateTemplate(programId: number, reason: string): Observable<any> {
  return this.http.post(`${this.baseUrl}CoachingProgram/certificate-templates/${programId}/reject`, { reason });
}

uploadCertificateTemplate(programId: number, file: File): Observable<any> {
  const formData = new FormData();
  formData.append('file', file);
  return this.http.post(`${this.baseUrl}CoachingProgram/${programId}/certificate-template`, formData);
}
saveCoachNote(programId: number, studentId: string, note: string): Observable<any> {
    return this.http.post(`${this.baseUrl}CoachingProgram/notes`, { programId, studentId, note });
}
    getProgramTemplate(programId: number) {
        return this.http
            .get<Result<ProgramCertificateDetails>>(
                this.baseUrl +
                    API_CONSTANTS.PROGRAM.GET_PROGRAM_TEMPLATE +
                    programId
            )
            .pipe(map((response) => response.data));
    }

    getStudentPrograms() {
        return this.http
            .get<Result<ProgramCard[]>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.GET_STUDENT_PROGRAMS
            )
            .pipe(map((response) => response.data));
    }
    getProgramsForAdmin() {
        return this.http
            .get<Result<CourseStats[]>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.ALL_PROGRAMS
            )
            .pipe(map((response) => response.data));
    }
    /**
     * Fetches the certificate template URL for a given programId
     */
    getCertificateUrl(programId: number): Observable<string> {
        return this.getProgramTemplate(programId).pipe(
            map((details: ProgramCertificateDetails | undefined) => details?.templateUrl || '')
        );
    }
    getStatistics() {
        return this.http
            .get<Result<PlatformStats>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.GET_STATICTS
            )
            .pipe(map((response) => response.data));
    }

    getMentorApprovalRequests() {
        return this.http
            .get<Result<MentorApprovalRequest[]>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.GET_MENTOR_APPROVAL_REQUESTS
            )
            .pipe(map((response) => response.data));
    }

    approveMentorApprovalRequest(requestId: number) {
        return this.http
            .post<Result<any>>(
                `${this.baseUrl}${API_CONSTANTS.PROGRAM.APPROVE_MENTOR_APPROVAL_REQUEST}${requestId}/approve`,
                null
            )
            .pipe(map((response) => response.data));
    }

    rejectMentorApprovalRequest(requestId: number, reason?: string) {
        return this.http
            .post<Result<any>>(
                `${this.baseUrl}${API_CONSTANTS.PROGRAM.REJECT_MENTOR_APPROVAL_REQUEST}${requestId}/reject`,
                { reason: reason?.trim() || null }
            )
            .pipe(map((response) => response.data));
    }

    getStudentsNotifications(programId: number) {
        return this.http
            .get<Result<StudentNotificationResponse[]>>(
                this.baseUrl +
                    API_CONSTANTS.PROGRAM
                        .GET_PROGRAM_STUDENTS_CHAT_NOTIFICATIONS +
                    programId
            )
            .pipe(map((response) => response.data));
    }
    importProgram(secretKey: string) {
        return this.http
            .post<Result<any>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.IMPORT_PROGRAM,
                { secretKey: secretKey.trim() }
            )
            .pipe(map((response) => response.data));
    }

    sendSubscribersEmail(payload: {
        programId: number;
        recipientUserIds: string[];
        sendToAll: boolean;
        subject: string;
        message: string;
    }) {
        return this.http
            .post<Result<any>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.SEND_SUBSCRIBERS_EMAIL,
                payload
            )
            .pipe(map((response) => response.data));
    }

    cloneProgram(sourceProgramId: number) {
        return this.http
            .post<Result<any>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.CLONE_PROGRAM,
                { sourceProgramId, copyAssets: true, copyExamQuestions: true }
            )
            .pipe(map((response) => response.data));
    }
    getProgramsForCoach(query: ProgramQuery) {
        let params = new HttpParams();
        if (query.title) params = params.set('title', query.title);
        if (query.index) params = params.set('index', query.index.toString());
        if (query.pageSize)
            params = params.set('pageSize', query.pageSize.toString());

        return this.http
            .get<Result<ProgramCard[]>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.ADMIN_PROGRAMS
            )
            .pipe(map((response) => response.data));
    }

    getProgramDetails(id: number) {
        return this.http
            .get<Result<ProgramDetails>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.GET_PROGRAM_DETAILS + id
            )
            .pipe(map((response) => response.data));
    }
    getProgramStudents(programId: number) {
        return this.http
            .get<Result<GetStudentsWithLevelResponse[]>>(
                this.baseUrl +
                    API_CONSTANTS.PROGRAM.UPDATE_PROGRAM_STUDENTS +
                    programId
            )
            .pipe(map((response) => response.data));
    }

    createProgram(formData: FormData) {
        return this.http
            .post<Result<number>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.CREATE_PROGRAM,
                formData
            )
            .pipe(map((response) => response.data));
    }

    createProgrambyAi(formData: FormData) {
        return this.http
            .post<Result<any>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.CREATE_PROGRAM_BY_AI,
                formData
            )
            .pipe(map((response) => response.data));
    }

    updateProgramDetails(program: FormData) {
        return this.http
            .put<Result<ProgramDetailsForUpdate>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.UPDATE_PROGRAM_DETAILS,
                program
            )
            .pipe(map((response) => response.data));
    }
  unsubscribeFromProgram(programId: number, userId?: string) {
    // تحويل إلى رقم والتأكد من صحته
    const numericId = Number(programId);
    if (isNaN(numericId) || numericId <= 0) {
        console.error(`Invalid programId: ${programId}. Expected a positive number.`);
        throw new Error('معرف البرنامج غير صالح. يرجى تحديث الصفحة والمحاولة مرة أخرى.');
    }
    const payload: any = userId ? { programId: numericId, userId } : { programId: numericId };
    return this.http.post<Result<any>>(
        this.baseUrl + API_CONSTANTS.PROGRAM.UNSUBSCRIBE_FROM_PROGRAM,
        payload
    );
}

    enrollStudentByCoach(programId: number, userId: string) {
        return this.http.post<Result<any>>(
            this.baseUrl + 'CoachingProgram/enroll-student',
            { programId, userId }
        );
    }
    getProgramDetailsForDashboard(programId: number) {
        return this.http
            .get<Result<ProgramDetailsForUpdate>>(
                this.baseUrl +
                    API_CONSTANTS.PROGRAM.GET_PROGRAM_DETAILS_FOR_DASHBOARD +
                    programId
            )
            .pipe(map((response) => response.data));
    }

    getContentSubscribers(contentId: number) {
        return this.http
            .get<Result<ContentSubscribers[]>>(
                this.baseUrl + API_CONSTANTS.CONTENT.GET_SUBSCRIBERS + contentId
            )
            .pipe(map((response) => response.data));
    }

    finishProgram(formData: FormData) {
        return this.http
            .post<Result<any>>(
                this.baseUrl + API_CONSTANTS.PROGRAM.FINISH_PROGRAM,
                formData
            )
            .pipe(map((response) => response.data));
    }

    getCoachSubscriptionStatus(): Observable<CoachSubscriptionStatus> {
        return this.http
            .get<Result<CoachSubscriptionStatus>>(
                `${this.baseUrl}${API_CONSTANTS.REGISTRATION.MY_STATUS}`
            )
            .pipe(map((response) => response.data!));
    }

    verifyRegistrationProof(registrationId: string, file: File): Observable<VerifyProofResponse> {
        const formData = new FormData();
        formData.append('file', file);
        return this.http
            .post<VerifyProofResponse>(
                `${this.baseUrl}${API_CONSTANTS.REGISTRATION.VERIFY_PROOF}${registrationId}/verify-proof`,
                formData
            );
    }

    verifyCoachSubscription(file: File): Observable<VerifyProofResponse> {
        const formData = new FormData();
        formData.append('file', file);
        return this.http
            .post<VerifyProofResponse>(
                `${this.baseUrl}${API_CONSTANTS.REGISTRATION.VERIFY_SUBSCRIPTION}`,
                formData
            );
    }
}
