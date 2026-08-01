export class Register{
    arName:string = '';
    email:string='';
    password:string='';
    title:string='';
    memberCode:string='';
}
export class Login {
    email: string = '';
    password: string = '';
}

export interface LoginResponse {
  token: string ;
  expiration: Date ;
}
export interface CreateCoachCommand {
  email: string;
  password: string;
  arName: string;
  title: string;
  isAiEnabled: boolean;
}
export interface UserResponse {
  id:string;
  userName: string;
  arName: string;
  email: string;
  title:string;
  isEmailConfirmed:boolean;
  isAiEnabled: boolean;
  roles?: string[];
  createdAt?: string;
  gender?: number;
  // Subscription fields (mainly for coaches)
  isSubscriptionEnabled?: boolean;
  subscriptionStartAt?: string | Date | null;
  subscriptionExpiresAt?: string | Date | null;
  // Server-computed: enabled AND (no expiry OR expiry > now)
  isSubscriptionActive?: boolean;
}

export interface UserCourses {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  progress: number;
  status: 'enrolled' | 'completed';
  enrolledDate: Date;
  completedDate?: Date;
  instructor: string;
  duration: string;
  certificateUrl?: string;
}
// 0 = Unknown, 1 = Female, 2 = Male
export enum GenderType {
  Unknown = 0,
  Female = 1,
  Male = 2,
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  title: string;
  avatar?: string;
  joinDate: Date;
  totalCourses: number;
  completedCourses: number;
  subscriptionExpiresAt?: string;
  isSubscriptionEnabled?: boolean;
  memberCode?: string;
  gender?: number;
}

//                     // ArName = user.ArName,
//                     // EnName = user.EnName,
//                     // ProfileImage = user.ProfileImage
export interface UpdateProfileResponse{
arName:string;
profileImage?:string;  
title:string;
gender?: number;
}

export interface UpdateUserForAdminResponse {
  title: string;
  email: string;
  arName: string;
  gender?: number;
}