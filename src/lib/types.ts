export type Currency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'AUD' | 'CAD' | 'AED';
export type Source = 'direct' | 'upwork' | 'fiverr' | 'linkedin' | 'referral';
export type PayVia = 'Mulya' | 'PayPal' | 'Stripe' | 'Wise' | 'Upwork' | 'Fiverr' | 'Bank';

export type Client = {
  id: string; name: string; company: string; email: string; phone: string;
  source: Source; currency: Currency; note: string; createdAt: number;
  /** A lead has not agreed to anything yet. */
  lead: boolean; leadValue?: number;
  /** What they wrote on the enquiry page. */
  ask?: string;
  /** The client who sent them. */
  referredBy?: string;
  lastHello?: number;
};

export type Option = { id: string; name: string; price: number; days: number; includes: string[] };

export type Proposal = {
  id: string; clientId: string; title: string; brief: string; summary: string;
  options: Option[]; notIncluded: string[]; questions: string[];
  depositPercent: number; revisions: number; currency: Currency;
  /** Added to late invoices, only if the client saw it here first. */
  lateFeePercent: number;
  /** Past work shown under the offer. */
  workIds: string[];
  token?: string; openIds?: string[];
  status: 'draft' | 'sent' | 'accepted' | 'declined';
  createdAt: number; sentAt?: number; openedAt?: number; opens: number;
  /** The record of what the client agreed to. Never edited after it is written. */
  accepted?: { by: string; at: number; optionId: string; price: number };
};

export type Task = { id: string; title: string; done: boolean };
export type Milestone = { id: string; title: string; amount: number; due: number; done: boolean; tasks: Task[]; invoiceId?: string };
export type Update = { id: string; at: number; from: 'me' | 'client'; text: string };
export type FileItem = {
  id: string; name: string; at: number; approved: boolean; size?: number;
  /** Where it's stored once uploaded, and the link the client gets. */
  path?: string; url?: string;
  /** The client sees it, but can only open it once everything billed is paid. */
  locked?: boolean;
};
export type Question = { id: string; q: string; a: string };
export type Praise = { id: string; text: string; by: string; at: number; public: boolean };
export type TimeEntry = { id: string; at: number; minutes: number; note: string };
export type Extra = { id: string; request: string; price: number; status: 'waiting' | 'accepted' };

export type Project = {
  id: string; clientId: string; proposalId?: string; title: string; currency: Currency;
  startAt: number; dueAt: number; done: boolean;
  milestones: Milestone[]; scope: string[]; notIncluded: string[];
  updates: Update[]; files: FileItem[]; time: TimeEntry[]; extras: Extra[];
  revisions: { used: number; limit: number };
  lateFeePercent: number; questions: Question[]; praise?: Praise; askedPraise?: number; token?: string;
};

export type Invoice = {
  id: string; number: string; clientId: string; projectId?: string; milestoneId?: string;
  /** 'platform' is money a marketplace paid out, so there is no invoice to send. */
  kind: 'invoice' | 'platform';
  items: { title: string; amount: number }[]; currency: Currency;
  issuedAt: number; dueAt: number; status: 'draft' | 'sent' | 'paid'; repeat: 'never' | 'monthly';
  exportUnderLut: boolean;
  paid?: { at: number; via: PayVia; fee: number };
  reminders: number[]; token?: string; opens?: number; openedAt?: number; openIds?: string[]; lateFeeAt?: number;
};

export type Expense = { id: string; title: string; amount: number; currency: Currency; at: number; category: string; projectId?: string; receipt?: string };

/** A piece of past work, used in proposals and on the enquiry page. */
export type Work = { id: string; title: string; client: string; result: string; story: string; link: string; at: number; projectId?: string };

export type Craft = 'software' | 'design' | 'video' | 'cad' | 'writing';

export type Profile = {
  name: string; business: string; email: string; craft: Craft;
  currency: Currency; rate: number; goal: number; taxPercent: number;
  payDetails: string; payLink: string; gstin: string; lut: string; address: string;
  theme: 'auto' | 'light' | 'dark'; about: string;
  enquiryOn: boolean; enquiryTitle: string; enquiryToken?: string; morning: boolean;
};

export type Data = {
  clients: Client[]; proposals: Proposal[]; projects: Project[]; invoices: Invoice[]; expenses: Expense[];
  profile: Profile; portfolio: Work[]; timer: { projectId: string; startedAt: number } | null;
  /** The last client action this account has taken in. Shared between devices. */
  seen: number;
};
