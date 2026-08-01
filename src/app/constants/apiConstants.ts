import { HttpStatusCode } from '@angular/common/http';

export const API_CONSTANTS = {
    AUTH: {
        LOGIN: 'User/login',
        REGISTER: 'User/signup',
        REFRESH_TOKEN: 'User/confirm-email',
        GET_USERS: 'User/users',
        CREATE_COACH: 'User/coach',
        EDIT_USER: 'User/edit',
        CONFIRM_USER_EMAIL_BY_ADMIN: 'User/confirm-email-admin/',
        SEND_CONFIRMATION_EMAIL: 'dev/send-confirmation',
        SEND_RESET_PASSWORD_EMAIL: 'User/send-reset-password-email',
        RESET_PASSWORD: 'User/reset-password',
        GET_USER_COURSE: 'User/user-courses/',
        GET_USER_DATA: 'User/user-data/',
        UPDATE_USER_FOR_ADMIN: 'User',
        ADMIN_RESET_PASSWORD: 'User/coach/reset-password',
        CHANGE_USER_ROLE: 'User/change-role',
        DELETE_USER: 'admin/users/',
        IMPERSONATE_USER: 'admin/users/',
        UPDATE_MEMBER_CODE: 'User',  // PUT User/{userId}/member-code
    },
    USER: {
        GET_ALL_USER: '/User/get-all-user',
        GET_USER_BY_ID: '/user/get-user-by-id',
        CREATE_USER: '/user/create-user',
        UPDATE_USER: '/user/update-user',
        DELETE_USER: '/user/delete-user',
    },
    AIEXAM:{
        GENERATE_QUESTIONS:'AIExam/',
        EVALUATE_QUESTION:'AIExam/evaluate',
        EVALUATE_ALL_QUESTIONS:'AIExam/evaluate-all'
    },
    SECTION: {
        CREATE_SECTION: 'ProgramSection',
        UPDATE_SECTION: 'ProgramSection',
        UPDATE_SECTION_INDEX: 'ProgramSection/index',
    },
    CONTENT: {
        CREATE_CONTENT: 'Content',
        GET_CONTENT_BY_ID: 'Content',
        GET_CONTENT_CHAT: 'Content/chat',
        SEND_MESSAGE: 'Content/chat',
        GET_SUBSCRIBERS: 'Content/subscribers/',
        PASS_STUDENT: 'Content/pass',
        GET_CONTENT_FOR_UPDATE: 'Content/edit/',
        GET_NEXT_PREV: 'Content/prev-next',
        UPDATE_CONTENT: 'Content/edit',
        SEND_AI_MESSAGE: 'Content/ai',
        GET_AI_CHAT: 'Content/ai/chat/',
        IS_LAST_CONTENT: 'Content/last',
        GET_FIRST_CONTENT:'Content/first/',
        GET_CURRENT_CONTENT:'Content/current/',
        CHECK_VIDEO_STATUS: 'Content/check-video-status',
        MOVE_CONTENT: 'Content/move',
        GENERATE_REPLY_SUGGESTIONS: 'Content/generate-reply-suggestions',
        STUDENTS_NEEDING_INTERVENTION: 'Content/students-needing-intervention'
    },
    CONTENT_ASSETS: {
        GET_ASSETS: 'content/',
        UPLOAD_ASSET: 'content/',
        DELETE_ASSET: 'content/',
    },
    QUESTION: {
        CREATE_QUESTION: 'Exam',
        GET_CONTENT_QUESTIONS: 'Exam/questions/',
        SUBMIT_QUESTIONS: 'Exam/solve',
    },
    PROGRAM: {
        GET_ALL_PROGRAMS: 'CoachingProgram',
        ADMIN_PROGRAMS: 'CoachingProgram/coach',
        GET_PROGRAM_BY_ID: 'CoachingProgram',
        REGISTER_IN_PROGRAM: 'CoachingProgram/',
        GET_PROGRAM_DETAILS: 'CoachingProgram/',
        CREATE_PROGRAM: 'CoachingProgram/',
        CREATE_PROGRAM_BY_AI: 'CoachingProgram/ai-generate',
        FINISH_PROGRAM: 'CoachingProgram/finish',
        GET_STUDENT_PROGRAMS: 'CoachingProgram/member',
        GET_SECTIONS_WITH_PROGRAMS: 'CoachingProgram/sections/',
        GET_PROGRAM_DETAILS_FOR_DASHBOARD: 'CoachingProgram/update-details/',
        GET_SECTIONS_FOR_DASHBOARD: 'CoachingProgram/dashboard-sections/',
        UPDATE_PROGRAM_DETAILS: 'CoachingProgram',
        UPDATE_PROGRAM_STUDENTS: 'CoachingProgram/program-subscribers/',
        GET_PROGRAM_MENTORS: 'CoachingProgram/mentors/',
        ADD_PROGRAM_MENTOR: 'CoachingProgram/mentors',
        GET_PROGRAM_STUDENTS_CHAT_NOTIFICATIONS:
            'CoachingProgram/students/chats/',
        SEND_SUBSCRIBERS_EMAIL: 'CoachingProgram/subscribers/email',
        GET_PROGRESS: 'progress',
        IMPORT_PROGRAM: 'CoachingProgram/import',
        ALL_PROGRAMS: 'CoachingProgram/programs-admin',
        GET_STATICTS: 'CoachingProgram/staticts',
        UPDATE_PROGRAM_STATUS: 'CoachingProgram/status',
        DELETE_PROGRAM: 'CoachingProgram/',
        CLONE_PROGRAM: 'CoachingProgram/clone',
        // إلغاء الاشتراك من البرنامج (طالب أو مشرف)
        UNSUBSCRIBE_FROM_PROGRAM: 'CoachingProgram/unsubscribe',
        GET_PROGRAM_TEMPLATE: 'CoachingProgram/template/',
        GET_MENTOR_APPROVAL_REQUESTS: 'CoachingProgram/mentor-requests',
        APPROVE_MENTOR_APPROVAL_REQUEST: 'CoachingProgram/mentor-requests/',
        REJECT_MENTOR_APPROVAL_REQUEST: 'CoachingProgram/mentor-requests/',
        SEARCH_PROGRAM_BY_NUMBER: 'programs/search',
        GET_PROGRAM_BY_NUMBER: 'programs/',
    },
    NOTIFICATION: {
        GET_NOTIFICATIONS: 'Notification',
        GET_NOTIFICATION_COUNT: 'Notification/count',
        MARK_NOTIFICATION_AS_READ: 'Notification',
    },
    REGISTRATION: {
        VERIFY_PROOF: 'registrations/',
        MY_STATUS: 'registrations/my-status',
        VERIFY_SUBSCRIPTION: 'registrations/users/verify-subscription-proof',
    },
    STRIPE: {
        CREATE_CHECKOUT: 'Stripe/create-checkout',
    },
    COUPON: {
        GET_ALL: 'Coupon',
        CREATE: 'Coupon',
        DELETE: 'Coupon/',
        TOGGLE: 'Coupon/',
        VALIDATE: 'Coupon/validate',
        REDEEM: 'Coupon/redeem',
        // Coach-specific
        COACH_GET: 'Coupon/coach',
        COACH_CREATE: 'Coupon/coach',
        COACH_DELETE: 'Coupon/coach/',
        COACH_TOGGLE: 'Coupon/coach/',
    },
    ADMIN_SUBSCRIPTION: {
        LIST: 'admin/subscriptions',
        CREATE: 'admin/subscriptions',
        UPDATE: 'admin/subscriptions/',
        CANCEL: 'admin/subscriptions/',     // POST /{id}/cancel
        DELETE: 'admin/subscriptions/',     // DELETE /{id}
    },
    TRAINER_SUBSCRIPTION: {
        GET_ALL: 'admin/trainers/subscriptions',
        MANAGE: 'admin/trainers/',
    },
    FORM: {
        GET_COACH_FORMS: 'CoachingForm/coach',
        GET_FORM_DETAILS: 'CoachingForm/',
        CREATE_FORM: 'CoachingForm',
        EDIT_FORM: 'CoachingForm',
        DELETE_FORM: 'CoachingForm/',
        GET_REGISTRATIONS_PREFIX: 'CoachingForm/',
        GET_REGISTRATIONS_SUFFIX: '/registrations',
        ADD_MESSAGE: 'CoachingForm/messages',
        EDIT_MESSAGE: 'CoachingForm/messages',
        DELETE_MESSAGE: 'CoachingForm/messages/',
        REORDER_MESSAGES: 'CoachingForm/messages/reorder',
        SHARE: 'CoachingForm/share/',
        REDEEM: 'CoachingForm/redeem',
        MY_REDEEMED: 'CoachingForm/my-redeemed',
        ADD_FIELD: 'CoachingForm/fields',
        EDIT_FIELD: 'CoachingForm/fields',
        DELETE_FIELD: 'CoachingForm/fields/',
        REORDER_FIELDS: 'CoachingForm/fields/reorder',
        CLONE: 'CoachingForm/clone',
        MY_CLONED: 'CoachingForm/my-cloned',
        BROADCAST: 'CoachingForm/broadcast',
        UPDATE_REGISTRATION_PREFIX: 'CoachingForm/registrations/',
        DELETE_REGISTRATION_PREFIX: 'CoachingForm/registrations/',
        ADD_LANDING_BLOCK: 'CoachingForm/landing-blocks',
        EDIT_LANDING_BLOCK: 'CoachingForm/landing-blocks',
        DELETE_LANDING_BLOCK: 'CoachingForm/landing-blocks/',
        REORDER_LANDING_BLOCKS: 'CoachingForm/landing-blocks/reorder',
        UPLOAD_LANDING_MEDIA: 'CoachingForm/landing-blocks/upload-media',
        PRESIGN_LANDING_UPLOAD: 'CoachingForm/landing-blocks/presign-upload',
        RESCHEDULE_DELIVERY: 'CoachingForm/deliveries/',
        DELETE_DELIVERY: 'CoachingForm/deliveries/',
    },
};

export const FILES = 'https://ariduniversity.com/Files/';
export const FILE_URL = 'https://ariduniversity.com/Files/';

export interface currentUser {
    email: string;
    userName: string;
    tokenExpired: boolean;
    roles: string[];
    id: string;
    isAiEnabled: boolean;
    subscriptionExpiresAt?: string;
    isSubscriptionEnabled?: boolean;
    profileImage?: string;
}

export class Result<T> {
    isSuccess!: boolean;
    statusCode!: HttpStatusCode;
    message?: string;
    data?: T;
}
