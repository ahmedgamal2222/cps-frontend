export enum FormFieldType {
  Text = 1,
  Textarea = 2,
  Email = 3,
  Phone = 4,
  Number = 5,
  Date = 6,
  Select = 7
}

export const FIELD_TYPE_LABELS: Record<FormFieldType, string> = {
  [FormFieldType.Text]: 'نص قصير',
  [FormFieldType.Textarea]: 'نص طويل',
  [FormFieldType.Email]: 'بريد إلكتروني',
  [FormFieldType.Phone]: 'رقم الهاتف',
  [FormFieldType.Number]: 'رقم',
  [FormFieldType.Date]: 'تاريخ',
  [FormFieldType.Select]: 'قائمة اختيار'
};

export const FIELD_TYPE_ICONS: Record<FormFieldType, string> = {
  [FormFieldType.Text]: 'text_fields',
  [FormFieldType.Textarea]: 'notes',
  [FormFieldType.Email]: 'email',
  [FormFieldType.Phone]: 'phone',
  [FormFieldType.Number]: 'pin',
  [FormFieldType.Date]: 'calendar_today',
  [FormFieldType.Select]: 'list'
};

export interface FormField {
  id: number;
  coachingFormId: number;
  label: string;
  placeholder?: string;
  fieldType: FormFieldType;
  options?: string;       // comma-separated for Select type
  isRequired: boolean;
  isDefault: boolean;
  order: number;
  // UI-only
  __editing?: boolean;
  __draft?: { label: string; placeholder: string; fieldType: FormFieldType; options: string; isRequired: boolean };
}

export interface FormFieldResponse {
  fieldId: number;
  label: string;
  fieldType: FormFieldType;
  value?: string;
}

export interface AddFieldPayload {
  formId: number;
  label: string;
  placeholder?: string;
  fieldType: FormFieldType;
  options?: string;
  isRequired: boolean;
}

export interface EditFieldPayload {
  fieldId: number;
  label: string;
  placeholder?: string;
  fieldType: FormFieldType;
  options?: string;
  isRequired: boolean;
}

export interface ReorderFieldsPayload {
  formId: number;
  fieldIds: number[];
}

export interface FieldResponseInput {
  fieldId: number;
  value?: string;
}

export interface CoachingForm {
  id: number;
  formCode: number;
  shareToken: string;
  title: string;
  description?: string;
  isActive: boolean;
  recordDate: string;
  messagesCount: number;
  registrationsCount: number;
  fieldsCount: number;
  coachName?: string;
  coachImage?: string;
  coachEmail?: string;
  coachPhone?: string;
  // Clone / redeem metadata
  clonedFromId?: number;
  clonedFromTitle?: string;
  isClone?: boolean;
}

export interface CloneFormPayload {
  formCode?: number;   // scenario 1: redeem by code (new owner)
  formId?: number;     // scenario 2: coach clones own form
}

export interface CoachingFormDetails extends CoachingForm {
  ownerId: string;
  scheduledMessages: ScheduledMessage[];
  fields: FormField[];
  landingBlocks: LandingBlock[];
  landingPageTheme?: string;
  landingSeoTitle?: string;
  landingSeoDescription?: string;
  landingOgImageUrl?: string;
  landingPageViews?: number;
  showWhatsappCheckbox?: boolean;
}

export interface ScheduledMessage {
  id: number;
  coachingFormId: number;
  subject: string;
  body: string;
  order: number;
  offsetMinutes: number;
  /** Flags: Email=1, WhatsApp=2, Sms=4 â€” combined e.g. 3 = Email+WhatsApp */
  deliveryChannels: number;
  recordDate: string;
  // UI-only transient fields (not from API)
  __editing?: boolean;
  __draft?: {
    subject: string;
    body: string;
    order: number;
    days: number;
    hours: number;
    minutes: number;
    deliveryChannels: number;
  };
}

export interface CreateFormPayload {
  title: string;
  description?: string;
  isActive: boolean;
}

export interface EditFormPayload {
  id: number;
  title: string;
  description?: string;
  isActive: boolean;
  showWhatsappCheckbox: boolean;
}

export interface AddMessagePayload {
  coachingFormId: number;
  subject: string;
  body: string;
  order?: number;
  offsetMinutes: number;
  deliveryChannels: number;
}

export interface EditMessagePayload {
  id: number;
  subject: string;
  body: string;
  order: number;
  offsetMinutes: number;
  deliveryChannels: number;
}

export interface ReorderPayload {
  coachingFormId: number;
  items: { id: number; order: number }[];
}

export interface RedeemPayload {
  formCode?: number;
  shareToken?: string;
  fieldResponses?: FieldResponseInput[];
}

export enum FormDeliveryStatus {
  Pending = 1,
  Sent = 2,
  Failed = 3,
  Cancelled = 4
}

export interface FormDelivery {
  id: number;
  scheduledMessageId: number;
  subject: string;
  body: string;
  order: number;
  scheduledFor: string;
  status: FormDeliveryStatus;
  sentAt?: string;
}

export interface RedeemedForm {
  registrationId: number;
  formId: number;
  formCode: number;
  title: string;
  description?: string;
  redeemDate: string;
  coachName?: string;
  deliveries: FormDelivery[];
  fieldResponses: FormFieldResponse[];
}

export interface RegistrationDelivery {
  id: number;
  coachingFormScheduledMessageId: number;
  subject?: string;
  scheduledFor: string;
  status: FormDeliveryStatus;
  sentAt?: string;
  failureReason?: string;
  // UI state
  __editMode?: boolean;
  __editDate?: string;
}

export interface FormRegistration {
  id: number;
  userId: string;
  userName?: string;
  userEmail?: string;
  userImage?: string;
  redeemDate: string;
  fieldResponses: FormFieldResponse[];
  deliveries?: RegistrationDelivery[];
}

export enum LandingBlockType {
  Heading = 1,
  Text = 2,
  Image = 3,
  Video = 4,
  Divider = 5,
  Spacer = 6,
  Button = 7,
  File = 8,
  Hero = 9,
  Features = 10,
  Testimonials = 11,
  Countdown = 12,
  FAQ = 13,
  Stats = 14,
  Gallery = 15,
  Checklist = 16,
  Quote = 17,
  Pointer = 18
}

export const LANDING_BLOCK_LABELS: Record<LandingBlockType, string> = {
  [LandingBlockType.Heading]: 'عنوان',
  [LandingBlockType.Text]: 'نص',
  [LandingBlockType.Image]: 'صورة',
  [LandingBlockType.Video]: 'فيديو',
  [LandingBlockType.Divider]: 'فاصل',
  [LandingBlockType.Spacer]: 'مسافة',
  [LandingBlockType.Button]: 'زر',
  [LandingBlockType.File]: 'ملف',
  [LandingBlockType.Hero]: 'هيرو (Hero)',
  [LandingBlockType.Features]: 'مميزات',
  [LandingBlockType.Testimonials]: 'آراء العملاء',
  [LandingBlockType.Countdown]: 'عداد تنازلي',
  [LandingBlockType.FAQ]: 'أسئلة شائعة',
  [LandingBlockType.Stats]: 'إحصائيات',
  [LandingBlockType.Gallery]: 'معرض صور',
  [LandingBlockType.Checklist]: 'قائمة تحقق',
  [LandingBlockType.Quote]: 'اقتباس',
  [LandingBlockType.Pointer]: 'أسهم وإشارات'
};
/** Single item inside a complex block (Features, FAQ, Stats, Testimonials, Gallery, Checklist). */
export interface LandingBlockItem {
  icon?: string;
  title?: string;
  text?: string;
  // Testimonials
  name?: string;
  role?: string;
  avatar?: string;
  rating?: number;
  // FAQ
  q?: string;
  a?: string;
  // Stats
  number?: string;
  label?: string;
  // Gallery
  url?: string;
  // Checklist
  checked?: boolean;
}

/** Typed settings object â€” matches backend LandingBlockSettings */
export interface LandingBlockSettings {
  alignment?: string;
  textColor?: string;
  bgColor?: string;
  annotationEmoji?: string;
  annotationText?: string;
  annotationTarget?: string;
  buttonStyle?: string;
  buttonColor?: string;
  level?: number;
  height?: number;
  targetDate?: string;
  items?: LandingBlockItem[];
}

export interface LandingBlock {
  id: number;
  coachingFormId: number;
  blockType: LandingBlockType;
  order: number;
  content?: string;
  secondaryContent?: string;
  mediaUrl?: string;
  settings?: LandingBlockSettings;
  isVisible?: boolean;
  // UI-only
  __editing?: boolean;
  __draft?: {
    content: string;
    secondaryContent: string;
    mediaUrl: string;
    alignment: string;
    textColor: string;
    bgColor: string;
    level: number | null;
    height: number | null;
    targetDate: string;
    items: LandingBlockItem[];
    annotationEmoji?: string;
    annotationText?: string;
    annotationTarget?: string;
    buttonStyle?: string;
    buttonColor?: string;
  };
}

export interface AddLandingBlockPayload {
  formId: number;
  blockType: LandingBlockType;
  content?: string;
  secondaryContent?: string;
  mediaUrl?: string;
  isVisible?: boolean;
  // Typed settings fields (no raw JSON)
  alignment?: string;
  textColor?: string;
  bgColor?: string;
  annotationEmoji?: string;
  annotationText?: string;
  annotationTarget?: string;
  level?: number;
  height?: number;
  targetDate?: string;
  items?: LandingBlockItem[];
  buttonStyle?: string;
  buttonColor?: string;
}

export interface EditLandingBlockPayload {
  blockId: number;
  content?: string;
  secondaryContent?: string;
  mediaUrl?: string;
  isVisible?: boolean;
  // Typed settings fields
  alignment?: string;
  textColor?: string;
  bgColor?: string;
  annotationEmoji?: string;
  annotationText?: string;
  annotationTarget?: string;
  level?: number;
  height?: number;
  targetDate?: string;
  items?: LandingBlockItem[];
  buttonStyle?: string;
  buttonColor?: string;
}

export interface ReorderLandingBlocksPayload {
  formId: number;
  blockIds: number[];
}

export interface CloneLandingBlockPayload {
  blockId: number;
}

export interface ToggleVisibilityPayload {
  blockId: number;
  isVisible: boolean;
}

export interface UpdateThemePayload {
  formId: number;
  themeJson?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImageUrl?: string;
}

