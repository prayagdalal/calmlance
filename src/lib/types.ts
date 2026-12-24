export type Currency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'AUD' | 'CAD' | 'AED';
export type Source = 'direct' | 'upwork' | 'fiverr' | 'linkedin' | 'referral';
export type PayVia = 'Mulya' | 'PayPal' | 'Stripe' | 'Wise' | 'Upwork' | 'Fiverr' | 'Bank';

export type Client = {
  id: string; name: string; company: string; email: string; phone: string;
  source: Source; currency: Currency; note: string; createdAt: number;
  /** A lead has not agreed to anything yet. */
  lead: boolean; leadValue?: number;
};

export type Option = { id: string; name: string; price: number; days: number; includes: string[] };

export type Proposal = {
  id: string; clientId: string; title: string; brief: string; summary: string;
  options: Option[]; notIncluded: string[]; questions: string[];
  depositPercent: number; revisions: number; currency: Currency;
  status: 'draft' | 'sent' | 'accepted' | 'declined';
  createdAt: number; sentAt?: number; openedAt?: number; opens: number;
  /** The record of what the client agreed to. Never edited after it is written. */
  accepted?: { by: string; at: number; optionId: string; price: number };
};

export type Task = { id: string; title: string; done: boolean };
export type Milestone = { id: string; title: string; amount: number; due: number; done: boolean; tasks: Task[]; invoiceId?: string };
export type Update = { id: string; at: number; from: 'me' | 'client'; text: string };
export type FileItem = { id: string; name: string; at: number; approved: boolean };
export type TimeEntry = { id: string; at: number; minutes: number; note: string };
export type Extra = { id: string; request: string; price: number; status: 'waiting' | 'accepted' };

export type Project = {
  id: string; clientId: string; proposalId?: string; title: string; currency: Currency;
  startAt: number; dueAt: number; done: boolean;
  milestones: Milestone[]; scope: string[]; notIncluded: string[];
  updates: Update[]; files: FileItem[]; time: TimeEntry[]; extras: Extra[];
  revisions: { used: number; limit: number };
};

export type Invoice = {
  id: string; number: string; clientId: string; projectId?: string; milestoneId?: string;
  /** 'platform' is money a marketplace paid out, so there is no invoice to send. */
  kind: 'invoice' | 'platform';
  items: { title: string; amount: number }[]; currency: Currency;
  issuedAt: number; dueAt: number; status: 'draft' | 'sent' | 'paid'; repeat: 'never' | 'monthly';
  exportUnderLut: boolean;
  paid?: { at: number; via: PayVia; fee: number };
  reminders: number[];
};

export type Expense = { id: string; title: string; amount: number; currency: Currency; at: number; category: string; projectId?: string };

export type Craft = 'software' | 'design' | 'video' | 'cad' | 'writing';

export type Profile = {
  name: string; business: string; email: string; craft: Craft;
  currency: Currency; rate: number; goal: number; taxPercent: number;
  payDetails: string; payLink: string; gstin: string; lut: string; address: string;
  theme: 'auto' | 'light' | 'dark'; about: string;
};

export type Data = {
  clients: Client[]; proposals: Proposal[]; projects: Project[]; invoices: Invoice[]; expenses: Expense[];
  profile: Profile; timer: { projectId: string; startedAt: number } | null;
};
