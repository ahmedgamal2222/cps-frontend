import { Routes } from '@angular/router';
import { HomeDemoTwoComponent } from './demos/home-demo-two/home-demo-two.component';
import { CourseDetailsPageComponent } from './pages/course-details-page/course-details-page.component';
import { RegisterComponent } from './pages/register-page/register.component';

import { LoginComponent } from './pages/login/login.component';
import { ProgramsComponent } from './pages/programs/programs.component';
import { UserProgramsComponent } from './pages/user-programs/user-programs.component';
import { AdminProgramsComponent } from './pages/admin-programs/admin-programs.component';
import { CreateProgramComponent } from './pages/create-program/create-program.component';
import { ProgramDashboardComponent } from './pages/program-dashboard/program-dashboard.component';
import { InstructorContentDetailsComponent } from './pages/content-details/content-details.component';
import { CreateQuestionComponent } from './pages/create-question/create-question.component';
import { ContentDashboardComponent } from './pages/content-dashboard/content-dashboard.component';
import { ExamComponent } from './pages/exam/exam.component';
import { SubscriptersComponent } from './pages/subscripters/subscripters.component';
import { LectureViewerComponent } from './pages/lecture-viewer/lecture-viewer.component';
import { UsersComponent } from './pages/users/users.component';
import { canActivateAdminGuard } from './Gaurds/admin.guard';
import { ProgramCompletedComponent } from './pages/program-completed/program-completed.component';
import { EmailConfirmedComponent } from './pages/email-confirmed/email-confirmed.component';
import { EmailConfirmationFailedComponent } from './pages/email-confirmation-failed/email-confirmation-failed.component';
import { ProgramStudentsComponent } from './pages/program-students/program-students.component';
import { StudentsChatNotificationsComponent } from './pages/students-chat-notifications/students-chat-notifications.component';
import { NotificationsComponent } from './pages/notifications/notifications.component';
// import { AdminDashboardComponent } from './pages/admin-dashboard/admin-dashboard.component';
// import { ProgramPlayerComponent } from './pages/program-player/program-player.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { EditProgramComponent } from './pages/edit-program/edit-program.component';
import { ProfileEditComponent } from './pages/edit-profile/edit-profile.component';
import { AiExamComponent } from './pages/ai-exam/ai-exam.component';
import { instructorGuard } from './Gaurds/instructor-guard.guard';
import { VerifyReceiptComponent } from './pages/verify-receipt/verify-receipt.component';
import { VerifySubscriptionComponent } from './pages/verify-subscription/verify-subscription.component';
import { AdminSubscriptionsComponent } from './pages/admin-subscriptions/admin-subscriptions.component';
import { AdminCouponsComponent } from './pages/admin-coupons/admin-coupons.component';
import { MyFormsComponent } from './pages/my-forms/my-forms.component';
import { MyCertificatesComponent } from './pages/my-certificates/my-certificates.component';
import { CreateFormComponent } from './pages/create-form/create-form.component';
import { FormDashboardComponent } from './pages/form-dashboard/form-dashboard.component';
import { FormPixelsComponent } from './pages/form-pixels/form-pixels.component';
import { FormShareComponent } from './pages/form-share/form-share.component';
import { CertificateViewerComponent } from './pages/certificate-viewer/certificate-viewer.component';
import { ForgotPasswordComponent } from './pages/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './pages/reset-password/reset-password.component';
import { PaymentSuccessComponent } from './pages/payment-success/payment-success.component';
import { PaymentCancelComponent } from './pages/payment-cancel/payment-cancel.component';
import { ErrorPageComponent } from './pages/error-page/error-page.component';
// import { LectureViewerComponent } from './pages/lecture-viewer/lecture-viewer.component';

export const routes: Routes = [
    { path: 'home', component: HomeDemoTwoComponent },
    { path: 'login', component: LoginComponent },
    { path: 'programs', component: ProgramsComponent },
    { path: 'program/dashboard/:id', component: ProgramDashboardComponent },
    { path: 'my-programs', component: AdminProgramsComponent },
    { path: 'questions/add/:id', component: CreateQuestionComponent },
    { path: 'dashboard/content/:id', component: ContentDashboardComponent },
    { path: 'exam/:id/:programId', component: ExamComponent },
    { path: 'create-program', component: CreateProgramComponent },
    { path: 'subscriptions', component: UserProgramsComponent },
    {
        path: 'content/subscribers/:programId/:contentId',
        component: SubscriptersComponent,
    },
    // { path: 'program/lectures/:contentId/:userId', component: LecturesComponent },
    {
        path: 'users',
        component: UsersComponent,
        canActivate: [canActivateAdminGuard],
    },
    {
        path: 'admin/subscriptions',
        component: AdminSubscriptionsComponent,
        canActivate: [canActivateAdminGuard],
    },
    {
        path: 'admin/coupons',
        component: AdminCouponsComponent,
        canActivate: [canActivateAdminGuard],
    },
    { path: 'program-completed', component: ProgramCompletedComponent },
    { path: 'email-confirmed', component: EmailConfirmedComponent },
    {
        path: 'email-confirmation-failed',
        component: EmailConfirmationFailedComponent,
    },
    {
        path: 'students/chats/:id',
        component: StudentsChatNotificationsComponent,
    },
    { path: 'program/students/:id', component: ProgramStudentsComponent },
    { path: 'notifications', component: NotificationsComponent },
    // { path: 'dashboard', component:  },
    // { path: 'program-player/:programId', component: ProgramPlayerComponent },
    { path: 'profile/:userId', component: ProfileComponent },
    { path: 'edit-profile', component: ProfileEditComponent },
    { path: 'ai-exam/:contentId/:programId', component: AiExamComponent },
    // {
    //     path: 'lecture-viewer/:programId/:contentId',
    //     component: LectureViewerComponent,
    // },
    {
        path: 'lecture-viewer/:programId',
        component: LectureViewerComponent,
    },
    // contentId, subscriber.userId,programId
    { path: 'program-details/:id', component: CourseDetailsPageComponent },
    {
        path: 'content-details/:contentId/:userId/:programId',
        component: InstructorContentDetailsComponent,
        // add gaurd
        canActivate: [instructorGuard],
    },

    { path: 'register', component: RegisterComponent },

    // Here add new component
    { path: 'verify-receipt/:registrationId/:programId', component: VerifyReceiptComponent },
    { path: 'verify-subscription', component: VerifySubscriptionComponent },
    { path: 'my-forms', component: MyFormsComponent },
    { path: 'my-certificates', component: MyCertificatesComponent },
    { path: 'create-form', component: CreateFormComponent },
    { path: 'form/dashboard/:id', component: FormDashboardComponent },
    { path: 'form/pixels/:formId', component: FormPixelsComponent },
    { path: 'form/:token', component: FormShareComponent },
    { path: 'certificate-viewer/:programId', component: CertificateViewerComponent },
    { path: 'forgot-password', component: ForgotPasswordComponent },
    { path: 'reset-password', component: ResetPasswordComponent },
    { path: 'payment-success', component: PaymentSuccessComponent },
    { path: 'payment-cancel', component: PaymentCancelComponent },
    { path: 'error', component: ErrorPageComponent },

    { path: '**', component: HomeDemoTwoComponent }, // This line will remain down from the whole component list
];
