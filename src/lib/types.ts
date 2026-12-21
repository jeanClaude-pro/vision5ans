export type Role = 'SUPERADMIN' | 'ADMIN' | 'PARTNER'
export type Currency = 'USD' | 'CDF'
export type Method = 'CASH' | 'MOBILE_MONEY' | 'BANK'
export type OperationType = 'CONTRIBUTION' | 'REPAYMENT' | 'DISBURSEMENT' | 'COMPANY_PAYOUT' | 'REVERSAL'
export type LoanStatus = 'SUBMITTED' | 'APPROVED' | 'ACTIVE' | 'REPAID' | 'REJECTED' | 'CANCELLED'

/** Amounts are decimal text from the server. They are formatted for display, never computed here. */
export type Money = string
export interface Person { id: string; fullName: string; reference: string }
export interface Me {
  user: { id: string; role: Role; reference: string; fullName: string; phone: string | null; email: string | null; language: 'fr' | 'en'; totpEnabled: boolean }
  csrfToken: string
  organisation: string
}
export interface Operation {
  id: string; reference: string; type: OperationType; status: 'POSTED' | 'REVERSED'; currency: Currency
  amount: Money; principal: Money; interest: Money; groupInterest?: Money; companyInterest?: Money
  balanceAfter: Money | null
  method: Method; externalRef: string | null; note: string | null; loanId: string | null; reversalOf: string | null
  partner: Person | null; recordedBy: Person | null; createdAt: string
}
export type InstalmentStatus = 'PAID' | 'PARTIAL' | 'UPCOMING' | 'DUE' | 'OVERDUE'
export interface Instalment { number: number; dueOn: string; principal: Money; interest: Money; payment: Money; paid?: Money; status?: InstalmentStatus; estimated?: boolean }
export interface Loan {
  id: string; reference: string; status: LoanStatus; currency: Currency; amount: Money; termMonths: number
  purpose: string | null; reason: string | null; rateBps: number | null; disbursedOn: string | null
  principalOutstanding: Money; interestOutstanding: Money; totalDue: Money; principalPaid: Money; interestPaid: Money
  nextDueOn: string | null; nextAmount: Money; overdue: boolean; overdueAmount: Money
  closedAt: string | null; partner: Person | null; createdAt: string
  /** Present on the detail of a loan that was paid out. */
  interestRule?: LoanPolicy['interestRule']; lastDueOn?: string; expectedTotal?: Money; futureInterest?: Money; estimatedRemaining?: Money; paidTotal?: Money; paidPercent?: number
  schedule?: Instalment[]
  charges?: { from: string; to: string; dueOn: string; base: Money; total: Money; paid: Money; group?: Money; company?: Money }[]
}
export interface Quote {
  id: string; expiresAt: string; currency: Currency; amount: Money; termMonths: number; rateBps: number; groupBps: number; companyBps: number; interestRule: LoanPolicy['interestRule']
  interest: Money; groupInterest: Money; companyInterest: Money; total: Money; firstDueOn: string; lastDueOn: string; schedule: Instalment[]
  refusal: { code: string; details: Record<string, unknown> } | null
}
export interface RepaymentQuote { currency: Currency; amount: Money; interest: Money; principal: Money; principalLeft: Money; totalLeft: Money; closesLoan: boolean }
export interface Contributions {
  currency: Currency; frequency: Frequency; expected: Money | null; total: Money; year: Money; count: number; pending: Money; pendingCount: number; lastAt: string | null
  period: Period & { missing: Money | null; percent: number | null }
  periods: Period[]
}
export type Frequency = 'WEEKLY' | 'MONTHLY' | 'VOLUNTARY'
export interface Period { start: string; end: string; amount: Money; status: 'PAID' | 'CURRENT' | 'PARTIAL' | 'MISSED' | 'NONE' }
export interface TimelineItem { id: string; kind: string; at: string; currency: Currency | null; values: Record<string, Money>; text: Record<string, string>; operationId: string | null; loanId: string | null }
export interface LoanPolicy {
  version: number; rateBps: number; groupBps: number; companyBps: number; interestRule: 'FULL_MONTH' | 'DAILY'
  maxTermMonths: number; maxActiveLoans: number; savingsMultiple: number | null
}
export interface PaymentRequest {
  id: string; kind: 'CONTRIBUTION' | 'REPAYMENT'; status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED'; currency: Currency
  amount: Money; method: Method; externalRef: string | null; loanId: string | null; reason: string | null
  operationId: string | null; partner: Person | null; createdAt: string
}
/** A page of a history. `next` leads to the following one. */
export interface Slice<T> { items: T[]; next: string | null }
export interface Page<T> { items: T[]; total: number; page: number; limit: number }
export interface UserRow {
  id: string; role: Role; reference: string; fullName: string; phone: string | null; email: string | null
  status: 'INVITED' | 'PENDING' | 'ACTIVE' | 'SUSPENDED'; totpEnabled: boolean; lastLoginAt: string | null; createdAt: string
}
export interface PartnerRow {
  id: string; fullName: string; reference: string; phone: string | null; status: UserRow['status']; overdue: boolean
  debts: { currency: Currency; amount: Money }[]
}
export interface AccessLink { url: string; expiresAt: string }

/** An in-person operation agreed by both people (see server challenge.service.ts). Both see these same fields. */
export interface Challenge {
  id: string; code: string; kind: 'CONTRIBUTION' | 'REPAYMENT' | 'DISBURSEMENT'
  status: 'PENDING' | 'APPROVED' | 'EXECUTING' | 'DONE' | 'REFUSED' | 'CANCELLED' | 'FAILED' | 'EXPIRED'
  startedBy: 'STAFF' | 'HOLDER'; currency: Currency; amount: Money; method: Method; externalRef: string | null
  loan: { id: string; reference: string | null } | null; partner: Person; staff: Person
  expiresAt: string; approvedAt: string | null; operationId: string | null; failure: string | null
  /** Only in the answer that creates it, for the QR code on staff's screen. */
  token?: string
}

/** The loan rule in words, with an example computed by the server. */
export interface LoanRuleInfo { rateBps: number; interestRule: 'FULL_MONTH' | 'DAILY'; example: { currency: Currency; amount: Money; interest: Money; total: Money } }
