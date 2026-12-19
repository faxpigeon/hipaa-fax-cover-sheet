export type NoticePreset = 'hipaa' | 'part2' | 'legal';
export type PaperSize = 'letter' | 'a4';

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
  date?: string | null;
  pages?: number;
  subject?: string;
  notes?: string;
  flags?: CoverSheetFlags;
  preset?: NoticePreset;
  paper?: PaperSize;
  subtitle?: string;
  notice?: string;
}

export interface TestSheetOptions {
  senderLabel?: string;
  testNumber?: string;
  date?: string | null;
  paper?: PaperSize;
}

export declare const DEFAULT_HIPAA_NOTICE: string;
export declare const PART2_NOTICE: string;
export declare const LEGAL_NOTICE: string;
export declare const NOTICE_PRESETS: Readonly<Record<NoticePreset, string>>;
export declare function generateCoverSheetBytes(options?: CoverSheetOptions): Uint8Array;
export declare function generateTestSheetBytes(options?: TestSheetOptions): Uint8Array;
export declare function generateCoverSheetPdf(options?: CoverSheetOptions): Uint8Array;
export declare function generateTestSheetPdf(options?: TestSheetOptions): Uint8Array;
