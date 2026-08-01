import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { from, map, Observable, switchMap } from 'rxjs';
import { environment } from '../../environments/environment.development';
import { API_CONSTANTS, Result } from '../constants/apiConstants';
import {
    AddFieldPayload,
    AddLandingBlockPayload,
    AddMessagePayload,
    CloneFormPayload,
    CoachingForm,
    CoachingFormDetails,
    CreateFormPayload,
    EditFieldPayload,
    EditFormPayload,
    EditLandingBlockPayload,
    EditMessagePayload,
    FormField,
    FormRegistration,
    LandingBlock,
    RedeemPayload,
    RedeemedForm,
    RegistrationDelivery,
    ReorderFieldsPayload,
    ReorderLandingBlocksPayload,
    ReorderPayload,
    ScheduledMessage,
} from '../models/form/forms';

@Injectable({ providedIn: 'root' })
export class FormsService {
    private baseUrl = environment.API_URL;
    constructor(private http: HttpClient) {}

    // Coach side --------------------------------------------------
    getCoachForms(): Observable<CoachingForm[] | undefined> {
        return this.http
            .get<Result<CoachingForm[]>>(this.baseUrl + API_CONSTANTS.FORM.GET_COACH_FORMS)
            .pipe(map((r) => r.data));
    }

    getFormDetails(id: number): Observable<CoachingFormDetails | undefined> {
        return this.http
            .get<Result<CoachingFormDetails>>(
                this.baseUrl + API_CONSTANTS.FORM.GET_FORM_DETAILS + id
            )
            .pipe(map((r) => r.data));
    }

    createForm(payload: CreateFormPayload) {
        return this.http
            .post<Result<{ id: number; formCode: number; shareToken: string }>>(
                this.baseUrl + API_CONSTANTS.FORM.CREATE_FORM,
                payload
            )
            .pipe(map((r) => r.data));
    }

    editForm(payload: EditFormPayload) {
        return this.http.put<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.EDIT_FORM,
            payload
        );
    }

    deleteForm(id: number) {
        return this.http.delete<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.DELETE_FORM + id
        );
    }

    getRegistrations(formId: number): Observable<FormRegistration[] | undefined> {
        return this.http
            .get<Result<FormRegistration[]>>(
                this.baseUrl +
                    API_CONSTANTS.FORM.GET_REGISTRATIONS_PREFIX +
                    formId +
                    API_CONSTANTS.FORM.GET_REGISTRATIONS_SUFFIX
            )
            .pipe(map((r) => r.data));
    }

    // Scheduled messages -----------------------------------------
    addMessage(payload: AddMessagePayload): Observable<ScheduledMessage | undefined> {
        return this.http
            .post<Result<ScheduledMessage>>(
                this.baseUrl + API_CONSTANTS.FORM.ADD_MESSAGE,
                payload
            )
            .pipe(map((r) => r.data));
    }

    editMessage(payload: EditMessagePayload) {
        return this.http.put<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.EDIT_MESSAGE,
            payload
        );
    }

    deleteMessage(id: number) {
        return this.http.delete<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.DELETE_MESSAGE + id
        );
    }

    reorderMessages(payload: ReorderPayload) {
        return this.http.put<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.REORDER_MESSAGES,
            payload
        );
    }

    // Public / share ---------------------------------------------
    getByShareToken(token: string): Observable<CoachingFormDetails | undefined> {
        return this.http
            .get<Result<CoachingFormDetails>>(this.baseUrl + API_CONSTANTS.FORM.SHARE + token)
            .pipe(map((r) => r.data));
    }

    // Redeem -----------------------------------------------------
    redeem(payload: RedeemPayload) {
        return this.http.post<Result<{ registrationId: number; formId: number }>>(
            this.baseUrl + API_CONSTANTS.FORM.REDEEM,
            payload
        );
    }

    getMyRedeemed(): Observable<RedeemedForm[] | undefined> {
        return this.http
            .get<Result<RedeemedForm[]>>(this.baseUrl + API_CONSTANTS.FORM.MY_REDEEMED)
            .pipe(map((r) => r.data));
    }

    /** Clone a form: formCode = redeem by code, formId = coach duplicates own form */
    cloneForm(payload: CloneFormPayload) {
        return this.http.post<Result<{ id: number; formCode: number; shareToken: string }>>(
            this.baseUrl + API_CONSTANTS.FORM.CLONE,
            payload
        );
    }

    /** Broadcast: إرسال رسالة فورية لجميع المتقدمين */
    broadcastMessage(payload: { formId: number; subject: string; body: string; deliveryChannels: number }) {
        return this.http.post<{ message?: string }>(this.baseUrl + API_CONSTANTS.FORM.BROADCAST, payload);
    }

    /** Update registration field responses (coach edit) */
    updateRegistration(registrationId: number, fieldResponses: { fieldId: number; value?: string }[]) {
        return this.http.put<{ message?: string }>(
            this.baseUrl + API_CONSTANTS.FORM.UPDATE_REGISTRATION_PREFIX + registrationId,
            { fieldResponses }
        );
    }

    /** Delete a registration (coach only) */
    deleteRegistration(registrationId: number) {
        return this.http.delete<{ message?: string }>(
            this.baseUrl + API_CONSTANTS.FORM.DELETE_REGISTRATION_PREFIX + registrationId
        );
    }

    /** Returns all forms this user owns that are clones (clonedFromId != null) */
    getMyClonedForms(): Observable<CoachingForm[] | undefined> {
        return this.http
            .get<Result<CoachingForm[]>>(this.baseUrl + API_CONSTANTS.FORM.MY_CLONED)
            .pipe(map((r) => r.data));
    }

    // Form Fields ------------------------------------------------
    addField(payload: AddFieldPayload): Observable<{ id: number; order: number } | undefined> {
        return this.http
            .post<Result<{ id: number; order: number }>>(
                this.baseUrl + API_CONSTANTS.FORM.ADD_FIELD,
                payload
            )
            .pipe(map((r) => r.data));
    }

    editField(payload: EditFieldPayload) {
        return this.http.put<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.EDIT_FIELD,
            payload
        );
    }

    deleteField(id: number) {
        return this.http.delete<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.DELETE_FIELD + id
        );
    }

    reorderFields(payload: ReorderFieldsPayload) {
        return this.http.put<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.REORDER_FIELDS,
            payload
        );
    }

    // Landing Page Builder ----------------------------------------
    addLandingBlock(payload: AddLandingBlockPayload): Observable<LandingBlock | undefined> {
        return this.http
            .post<Result<LandingBlock>>(
                this.baseUrl + API_CONSTANTS.FORM.ADD_LANDING_BLOCK,
                payload
            )
            .pipe(map((r) => r.data));
    }

    editLandingBlock(payload: EditLandingBlockPayload) {
        return this.http.put<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.EDIT_LANDING_BLOCK,
            payload
        );
    }

    deleteLandingBlock(id: number) {
        return this.http.delete<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.DELETE_LANDING_BLOCK + id
        );
    }

    reorderLandingBlocks(payload: ReorderLandingBlocksPayload) {
        return this.http.put<Result<any>>(
            this.baseUrl + API_CONSTANTS.FORM.REORDER_LANDING_BLOCKS,
            payload
        );
    }

    /** Upload a document file (PDF, Word, etc.) via multipart form-data to the regular upload endpoint. */
    uploadLandingFile(file: File): Observable<string> {
        const form = new FormData();
        form.append('file', file, file.name);
        return this.http
            .post<Result<{ url: string }>>(
                this.baseUrl + API_CONSTANTS.FORM.UPLOAD_LANDING_MEDIA,
                form
            )
            .pipe(map(r => r.data!.url));
    }

    uploadLandingMedia(file: File): Observable<string> {
        // Step 1: ask backend for a presigned PUT URL (small request, goes through Cloudflare fine)
        return this.http
            .post<Result<{ uploadUrl: string; publicUrl: string }>>(
                this.baseUrl + API_CONSTANTS.FORM.PRESIGN_LANDING_UPLOAD,
                { fileName: file.name, contentType: file.type }
            )
            .pipe(
                switchMap(r => {
                    const { uploadUrl, publicUrl } = r.data!;
                    // Step 2: PUT the file DIRECTLY to DigitalOcean Spaces, bypassing Cloudflare.
                    // Use fetch (not HttpClient) so the auth interceptor does NOT inject
                    // the JWT header — extra headers break the S3 presigned URL signature.
                    return from(
                        fetch(uploadUrl, {
                            method: 'PUT',
                            body: file,
                            headers: {
                                'Content-Type': file.type,
                                'x-amz-acl': 'public-read',  // make uploaded file publicly accessible
                            },
                        }).then(res => {
                            if (!res.ok) throw new Error(`فشل رفع الملف إلى التخزين (${res.status})`);
                            return publicUrl;
                        })
                    );
                })
            );
    }

    // Helpers
    buildShareLink(shareToken: string): string {
        const origin =
            typeof window !== 'undefined' && window.location
                ? window.location.origin
                : 'https://cps.arid.my';
        return `${origin}/form/${shareToken}`;
    }

    /** Track a landing page view (anonymous) */
    trackLandingView(formId: number): Observable<any> {
        return this.http.post(`${this.baseUrl}CoachingForm/${formId}/landing-view`, {});
    }

    /** Reschedule a delivery (coach) */
    rescheduleDelivery(id: number, scheduledFor: string): Observable<Result<any>> {
        return this.http.put<Result<any>>(
            `${this.baseUrl}${API_CONSTANTS.FORM.RESCHEDULE_DELIVERY}${id}`,
            { scheduledFor }
        );
    }

    /** Delete (cancel) a delivery (coach) */
    deleteDelivery(id: number): Observable<Result<any>> {
        return this.http.delete<Result<any>>(
            `${this.baseUrl}${API_CONSTANTS.FORM.DELETE_DELIVERY}${id}`
        );
    }
}
