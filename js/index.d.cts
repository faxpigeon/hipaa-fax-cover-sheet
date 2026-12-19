export interface CoverSheetFlags {
  urgent?: boolean;
  forReview?: boolean;
  pleaseComment?: boolean;
  pleaseReply?: boolean;
}

export interface CoverSheetOptions {
  toName?: string;
  toOrganization?: string;
  toFax?: string;
  toPhone?: string;
  fromName?: string;
  fromOrganization?: string;
  fromFax?: string;
  fromPhone?: string;
  date?: string;
  pages?: number;
  subject?: string;
  notes?: string;
  flags?: CoverSheetFlags;
  notice?: string;
}

export interface TestSheetOptions {
  senderLabel?: string;
  testNumber?: string;
  date?: string;
}

export declare const DEFAULT_HIPAA_NOTICE: string;
export declare function generateCoverSheetPdf(options?: CoverSheetOptions): Buffer;
export declare function generateTestSheetPdf(options?: TestSheetOptions): Buffer;
