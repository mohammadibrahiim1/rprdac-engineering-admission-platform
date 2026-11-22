export interface ApplicationSettings {
  isActive: boolean;
  startDate: string;
  endDate: string;
  buttonText: string;
  buttonLink: string;
}

export interface AdmissionTestSettings {
  isActive: boolean;
  examDate: string;
}

export interface OfficeHourSettings {
  isActive: boolean;
  openingTime: string;
  closingTime: string;
  weeklyHoliday: string;
  message: string;
}

export interface TimelineFormData {
  session: string;
  title: string;
  description: string;
  application: ApplicationSettings;
  admissionTest: AdmissionTestSettings;
  officeHour: OfficeHourSettings;
}

export interface AdmissionTimelineItem {
  _id: string;
  session: string;
  title: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  application?: Partial<ApplicationSettings>;
  admissionTest?: Partial<AdmissionTestSettings>;
  officeHour?: Partial<OfficeHourSettings>;
  createdAt?: string | Date;
}

export interface AdmissionTimelineContainerReturn {
  timelines: AdmissionTimelineItem[];
  activeData: AdmissionTimelineItem | null | undefined;
  isLoadingList: boolean;
  isErrorList: boolean;
  isLoadingActive: boolean;
  isErrorActive: boolean;
  isSubmitting: boolean;
  isDeleting: boolean;
  isModalOpen: boolean;
  editingItem: AdmissionTimelineItem | null;
  handleOpenCreate: () => void;
  handleOpenEdit: (item: AdmissionTimelineItem) => void;
  handleCloseModal: () => void;
  handleDeleteSelected: (ids: string[]) => Promise<void>;
  handleSubmitForm: (formData: TimelineFormData) => Promise<void>;
}
