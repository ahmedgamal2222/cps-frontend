import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { BehaviorSubject, map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';
import {
    API_CONSTANTS,
    currentUser,
    Result,
} from '../../constants/apiConstants';
import { CredentialResponse } from 'google-one-tap';

import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import {
    CreateCoachCommand,
    Login,
    Register,
    UpdateProfileResponse,
    UpdateUserForAdminResponse,
    UserCourses,
    UserProfile,
    UserResponse,
} from '../../models/auth/auth';
import { CookieService } from 'ngx-cookie-service';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
    providedIn: 'root',
})
export class AuthService {
    baseUrl: string = environment.API_URL;
    isLoggedIn: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);
    currentUser: BehaviorSubject<currentUser | null> =
        new BehaviorSubject<currentUser | null>(null);

    constructor(
        private http: HttpClient,
        private router: Router,
        private cookieService: CookieService,
        @Inject(PLATFORM_ID) private platformId: object
    ) {}
    getCurrentUser(): currentUser | null {
        return this.currentUser.value;
    }

    getIsLoggedIn(): Observable<boolean> {
        return this.isLoggedIn.asObservable();
    }
    login(login: Login) {
        return this.http.post<Result<string>>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.LOGIN}`,
            login
        );
    }
    logout() {
        if (isPlatformBrowser(this.platformId))
            localStorage.removeItem('token');

        this.isLoggedIn.next(false);
        this.currentUser.next(null);
        this.router.navigate(['/login']);
    }


    register(register: Register) {
        return this.http.post<Result<string>>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.REGISTER}`,
            register
        );
    }
    getUsers() {
        return this.http
            .get<Result<UserResponse[]>>(
                `${this.baseUrl}${API_CONSTANTS.AUTH.GET_USERS}`
            )
            .pipe(map((response) => response.data));
    }
    createCoach(command: CreateCoachCommand) {
        return this.http.post<Result<string>>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.CREATE_COACH}`,
            command
        );
    }

    UpdateUserForAdmin(
        id: string,
        title: string,
        email: string,
        arName: string,
        isAiEnabled: boolean,
        gender: number
    ) {
        return this.http
            .put<Result<UpdateUserForAdminResponse>>(
                `${this.baseUrl}${API_CONSTANTS.AUTH.UPDATE_USER_FOR_ADMIN}`,
                { id, title, email, arName, isAiEnabled, gender }
            )
            .pipe(map((response) => response.data));
    }

    adminResetPassword(userId: string, newPassword: string) {
        return this.http.post<{ message: string }>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.ADMIN_RESET_PASSWORD}`,
            { userId, newPassword }
        );
    }

    changeUserRole(id: string, newRole: string) {
        return this.http
            .post<Result<any>>(
                `${this.baseUrl}${API_CONSTANTS.AUTH.CHANGE_USER_ROLE}`,
                { id, newRole }
            )
            .pipe(map((response) => response));
    }

    deleteUser(userId: string) {
        return this.http.delete<any>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.DELETE_USER}${userId}`
        );
    }

    impersonateUser(userId: string) {
        return this.http.post<any>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.IMPERSONATE_USER}${userId}/impersonate`,
            {}
        );
    }
    updateProfile(formData: FormData) {
        return this.http
            .put<Result<UpdateProfileResponse>>(
                `${this.baseUrl}${API_CONSTANTS.AUTH.EDIT_USER}`,
                formData
            )
            .pipe(map((response) => response.data));
    }

    updateStudentMemberCode(userId: string, memberCode: string) {
        return this.http.put<any>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.UPDATE_MEMBER_CODE}/${userId}/member-code`,
            { memberCode }
        );
    }
    // decodeTokenToUser(): currentUser | null {
    //     let token: string | null = '';
    //     if (isPlatformBrowser(this.platformId)) {
    //         token = localStorage.getItem('token');
    //     }
    //     if (!token) {
    //         return null;
    //     }
    //     try {
    //         const base64Url = token.split('.')[1];
    //         const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    //         const jsonPayload = decodeURIComponent(
    //             atob(base64)
    //                 .split('')
    //                 .map(
    //                     (c) =>
    //                         '%' +
    //                         ('00' + c.charCodeAt(0).toString(16)).slice(-2)
    //                 )
    //                 .join('')
    //         );

    //         const payload = JSON.parse(jsonPayload);

    //         const exp = payload.exp;
    //         const currentTime = Math.floor(Date.now() / 1000);
    //         if (!exp || exp <= currentTime) {
    //             return null; // Token is expired
    //         }

    //         return {
    //             email:
    //                 payload[
    //                     'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'
    //                 ] || '',
    //             userName: payload.ArName || '',
    //             tokenExpired: false,
    //             roles:
    //                 payload[
    //                     'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'
    //                 ] || [],
    //             id: payload.sub || '',
    //         };
    //     } catch (error) {
    //         console.error('Error decoding token:', error);
    //         return null;
    //     }
    // }

    decodeTokenToUser(): currentUser | null {
        if (!isPlatformBrowser(this.platformId)) return null;

        const token = localStorage.getItem('token');
        if (!token) return null;

        try {
            // --- Decode ---
            const base64Url = token.split('.')[1];
            const json = JSON.parse(
                decodeURIComponent(
                    atob(base64Url.replace(/-/g, '+').replace(/_/g, '/'))
                        .split('')
                        .map(
                            (c) =>
                                '%' +
                                ('00' + c.charCodeAt(0).toString(16)).slice(-2)
                        )
                        .join('')
                )
            );

            // --- Expiry check ---
            if (!json.exp || json.exp <= Math.floor(Date.now() / 1000))
                return null;

            // --- Claims mapping ---
            const rawRoles =
                json[
                    'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'
                ];

            return {
                email:
                    json[
                        'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'
                    ] ?? '',
                userName: json.ArName ?? '',
                tokenExpired: false,
                roles: Array.isArray(rawRoles)
                    ? rawRoles
                    : rawRoles
                    ? [rawRoles]
                    : [],
                id: json.sub ?? '',
                isAiEnabled: json.IsAiEnabled === 'true' || json.IsAiEnabled === true,
                subscriptionExpiresAt: json.SubscriptionExpiresAt ?? undefined,
                isSubscriptionEnabled: json.IsSubscriptionEnabled === 'true' || json.IsSubscriptionEnabled === true,
                profileImage: json.ProfileImage || undefined,
            };
        } catch (err) {
            console.error('Error decoding token:', err);
            return null;
        }
    }

    getUserCourses(userId: string) {
        return this.http
            .get<Result<UserCourses[]>>(
                `${this.baseUrl}${API_CONSTANTS.AUTH.GET_USER_COURSE}${userId}`
            )
            .pipe(map((response) => response.data));
    }
    getUserData(userId: string) {
        return this.http
            .get<Result<UserProfile>>(
                `${this.baseUrl}${API_CONSTANTS.AUTH.GET_USER_DATA}${userId}`
            )
            .pipe(map((response) => response.data));
    }

    confirmUserEmail(userId: string) {
        return this.http
            .put<Result<any>>(
                `${this.baseUrl}${API_CONSTANTS.AUTH.CONFIRM_USER_EMAIL_BY_ADMIN}`,
                { userId }
            )
            .pipe(map((response) => response.data));
    }

    sendConfirmationEmail(email: string) {
        return this.http.post<Result<any>>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.SEND_CONFIRMATION_EMAIL}`,
            { email }
        );
    }

    sendResetPasswordEmail(email: string, callbackUrlBase?: string) {
        return this.http.post<{ message: string }>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.SEND_RESET_PASSWORD_EMAIL}`,
            { email, callbackUrlBase }
        );
    }

    resetPassword(userId: string, token: string, newPassword: string) {
        return this.http.post<{ message: string }>(
            `${this.baseUrl}${API_CONSTANTS.AUTH.RESET_PASSWORD}`,
            { userId, token, newPassword }
        );
    }
}
