export class ProgramQuery {
    title: string;
    index: number;
    pageSize: number;

    constructor(title: string, index: number, pageSize: number) {
        this.title = title;
        this.index = index;
        this.pageSize = pageSize;
    }
}

export interface ProgramNumberResult {
    id: number;
    programCode?: number;
    title: string;
    details?: string;
    price: number;
    coverUrl?: string;
    status: string;
}
export interface ProgramCertificateInfo {
  id: number;
  title: string;
  coachName: string;
  certificateTemplateUrl?: string;
  certificateTemplateStatus?: string; // 'None','Pending','Approved','Rejected'
  certificateTemplateSource?: string; // 'Coach','Admin'
}
export interface ProgramCard {
    id: number;
    programCode?: number;
    title: string;
    details: string;
    image?: string;
    price: number;
    duration: string;
    coachName: string;
    coachImage?: string;
    registrationId?: string;
    trialExpiresAt?: string;
    isPaymentVerified?: boolean;
    roles?: string[]; // أدوار المستخدم في البرنامج
    // ✅ حقول جديدة لدعم قالب الشهادة
    certificateTemplateStatus?: string; // 'None', 'Pending', 'Approved', 'Rejected'
    certificateTemplateSource?: string; // 'Coach', 'Admin'
}

export interface ProgramDetails {
    id: number;
    programCode?: number;
    title: string;
    details: string;
    duration: number; // in days
    recordDate: string; // or Date, depending on how you handle it
    price: number;
    coachName: string;
    coachImage: string;
    coachTitle: string;
    cover: string;
    isUserRegistered: boolean;
    noParticipants: number;
    isRegistered: boolean;
    coachId: string;
}

export interface Base {
    id: number;
    name: string;
    index: number;
}

export interface ContentResponse {
    title: string;
    id: number;
    messagesCount?: number;
}

export interface CourseStats {
    id: number;
    programCode?: number;
    title: string;
    instructor: string;
    studentsCount: number;
    price: number;
    status: CoachingProgramStatus;
    createdAt: Date;
}

export interface PlatformStats {
    totalCourses: number;
    totalStudents: number;
    totalInstructors: number;
    totalMentors: number;
}

export enum MentorApprovalRequestStatus {
    Pending = 0,
    Approved = 1,
    Rejected = 2,
}

export interface MentorApprovalRequest {
    requestId: number;
    programId: number;
    programTitle: string;
    coachId: string;
    coachName: string;
    mentorId: string;
    mentorName: string;
    mentorEmail: string;
    mentorTitle: string;          // المسمى الوظيفي للمنتور
    mentorMemberCode: string;     // رقم العضوية
    requestedAt: string;
    status: MentorApprovalRequestStatus;
}

export interface StudentNotificationResponse {
    userId: string;
    email: string;
    arName: string;
    contents: ContentResponse[];
}

export interface SectionContent extends Base {
    status?: ContentStatus;
    contentType: ContentType;
    minutes: number;
    passingRequirement: ContentPassingRequirement;
}

export enum ContentStatus {
    Progressing = 1,
    PoorProgressing = 2,
    GoodProgressing = 3,
    Finished = 4,
}

export interface Section extends Base {
    contents: SectionContent[];
    isExpanded?: boolean;
}

export enum ContentType {
    Vimeo = 0,
    YouTube = 1,
    File = 2,
    Website = 3,
    Loom = 4,
    Image = 5,
    Text = 6
}

export enum ContentPassingRequirement {
    None = 0,
    Exam = 1,
    Comment = 2,
    Manually = 3,
    AiExam = 4,
    ConversationalEssay = 5,
}

export interface ProgramDetailsForUpdate {
    programId: number;
    programCode?: number;
    details: string;
    title: string;
    duration: number;
    coverUrl?: string;
    secretKey: string; // Guid represented as string
    status: CoachingProgramStatus;
    certificateTemplate?: string;
    aiGeneralInstructions?: string;
    price: number;
    // ✅ حقول حالة قالب الشهادة (جديدة)
    certificateTemplateStatus?: string;  // 'None', 'Pending', 'Approved', 'Rejected'
    certificateTemplateSource?: string;  // 'Coach', 'Admin'
}

export enum CoachingProgramStatus {
    Active = 1,
    InActive = 2,
    Deleted = 3,
}

export interface ProgramCertificateDetails {
    templateUrl: string;
    programId: number;
    programName: string;
}

export interface RegistrationResult {
    registrationId: string;
}

export interface VerifyProofResponse {
    success: boolean;
    message?: string;
    errors?: string[];
}

export interface CoachSubscriptionStatus {
    registrationId: string;
    trialExpiresAt: string;
    isPaymentVerified: boolean;
}