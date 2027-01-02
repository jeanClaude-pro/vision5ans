export type Role = 'SUPERADMIN' | 'ADMIN' | 'PARTNER'
export type Currency = 'USD' | 'CDF'
export type Method = 'CASH' | 'MOBILE_MONEY' | 'BANK'
export type OperationType = 'CONTRIBUTION' | 'REPAYMENT' | 'DISBURSEMENT' | 'INTEREST' | 'OPENING_CASH' | 'COMPANY_PAYOUT' | 'CASH_SURPLUS' | 'CASH_SHORTAGE' | 'REVERSAL'
/** HISTORICAL and OPENING: from before the app, entered later. */
export type Origin = 'CURRENT' | 'HISTORICAL' | 'OPENING'
/** Where a loan stands, in one word, worked out by the server. */
export type LoanStage = 'PENDING' | 'AWAITING_PAYOUT' | 'ACTIVE' | 'PARTIAL' | 'OVERDUE' | 'REPAID' | 'REJECTED' | 'CANCELLED'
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
  method: Method | 'UNKNOWN'; externalRef: string | null; note: string | null; loanId: string | null; reversalOf: string | null
  /** When it happened (null when nobody knows); `createdAt` is when it was recorded. */
  origin: Origin; effectiveAt: string | null; missing: string[]; recordId: string | null
  partner: Person | null; recordedBy: Person | null; createdAt: string
}
/** The answer to a payout: the money handed over, and the one-time interest received with it. */
export interface Payout extends Operation { interestOperation: Operation | null }
export type InstalmentStatus = 'PAID' | 'PARTIAL' | 'UPCOMING' | 'DUE' | 'OVERDUE'
export interface Instalment { number: number; dueOn: string; principal: Money; interest: Money; payment: Money; paid?: Money; status?: InstalmentStatus; estimated?: boolean }
/** One of the three parts of a loan, due on a date of the calendar. */
export interface LoanPart { number: number; dateId: string; dueOn: string; amount: Money; paid: Money; left: Money; status: InstalmentStatus }
export interface Loan {
  id: string; reference: string; status: LoanStatus; stage: LoanStage; currency: Currency; amount: Money; termMonths: number | null
  purpose: string | null; reason: string | null; rateBps: number | null; interestRule: InterestRule | null; disbursedOn: string | null; dueOn: string | null; daysLeft: number | null
  /** The whole interest and its two shares (null for loans older than the app, when nobody recorded them). */
  interestTotal: Money; groupInterest: Money | null; companyInterest: Money | null; interestPaidOn: string | null
  paidTotal: Money; paidPercent: number; origin: Origin; originalRef: string | null; missing: string[]
  approvedAt: string | null; approvedBy: Person | null; disbursedBy: Person | null
  principalOutstanding: Money; interestOutstanding: Money; totalDue: Money; principalPaid: Money; interestPaid: Money
  nextDueOn: string | null; nextAmount: Money; overdue: boolean; overdueAmount: Money
  /** Null for a loan with one single deadline. */
  parts: LoanPart[] | null
  closedAt: string | null; partner: Person | null; createdAt: string
  /** Present on the detail of a loan that was paid out. */
  lastDueOn?: string; expectedTotal?: Money; futureInterest?: Money; estimatedRemaining?: Money
  schedule?: Instalment[]
  charges?: { from: string; to: string; dueOn: string; base: Money; total: Money; paid: Money; group?: Money; company?: Money }[]
}
export interface Quote {
  id: string; expiresAt: string; currency: Currency; amount: Money; termMonths: number; rateBps: number; groupBps: number; companyBps: number
  /** `interest` is paid once, when `received` is handed over. Then only `toRepay` is owed, by `dueOn`. */
  interest: Money; groupInterest: Money; companyInterest: Money; received: Money; toRepay: Money; total: Money; dueOn: string; parts: Money[]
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
/** UPFRONT is the rule of every new loan. The others only describe loans accepted before it. */
export type InterestRule = 'UPFRONT' | 'FULL_MONTH' | 'DAILY' | 'HISTORICAL'
export interface LoanPolicy {
  version: number; rateBps: number; groupBps: number; companyBps: number; interestRule: InterestRule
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
  id: string; fullName: string; reference: string; phone: string | null; status: UserRow['status']; role: Role; overdue: boolean
  debts: { currency: Currency; amount: Money }[]
}
export interface AccessLink { url: string; expiresAt: string }

/** An in-person operation agreed by both people (see server challenge.service.ts). Both see these same fields. */
export interface Challenge {
  id: string; code: string; kind: 'CONTRIBUTION' | 'REPAYMENT' | 'DISBURSEMENT'
  status: 'PENDING' | 'APPROVED' | 'EXECUTING' | 'DONE' | 'REFUSED' | 'CANCELLED' | 'FAILED' | 'EXPIRED'
  startedBy: 'STAFF' | 'HOLDER'; currency: Currency; amount: Money; method: Method; externalRef: string | null
  loan: { id: string; reference: string | null } | null; partner: Person; staff: Person
  /** For a payout: the one-time interest the borrower hands over at the same moment. */
  interest: { amount: Money; method: Method; externalRef: string | null } | null
  expiresAt: string; approvedAt: string | null; operationId: string | null; failure: string | null
  /** Only in the answer that creates it, for the QR code on staff's screen. */
  token?: string
}

/** The loan rule in words, with an example computed by the server. */
export interface LoanRuleInfo { rateBps: number; interestRule: 'UPFRONT'; example: { currency: Currency; amount: Money; interest: Money; group: Money; company: Money; toRepay: Money } }

// ───────────── The financial record of a member

export interface Fiche {
  member: { id: string; fullName: string; reference: string; role: Role; status: UserRow['status']; registeredOn: string; memberSince: string | null; phone: string | null; token: string | null }
  currency: 'USD'
  contributed: Money; contributedBefore: Money; contributionCount: number; savings: Money
  loanCount: number; activeLoans: number; repaidLoans: number; overdueLoans: number; pendingLoans: number; awaitingLoans: number
  borrowed: Money; repaid: Money; interestPaid: Money; outstanding: Money; interestDue: Money; totalDue: Money
  nextDeadline: { on: string; amount: Money; loanId: string; reference: string; daysLeft: number | null; overdue: boolean } | null
  firstContributionOn: string | null; lastContribution: { on: string; amount: Money; reference: string } | null; lastRepayment: { on: string; amount: Money; reference: string } | null
  pendingContributions: { count: number; total: Money }; pendingRepayments: { count: number; total: Money }
  standing: 'UP_TO_DATE' | 'BORROWING' | 'OVERDUE'; reconciled: boolean; archive: { currency: Currency; savings: Money; debt: Money }[]
}
export interface FicheContributions extends Page<Operation> { pending: PaymentRequest[]; confirmed: Money; reversed: Money }
export type FicheLoan = Loan & { movements: Operation[] }
export interface StatementRow {
  id: string; on: string | null; recordedOn: string; reference: string; type: OperationType; of: OperationType | null; status: Operation['status']; origin: Origin; note: string | null
  loan: { id: string; reference: string } | null; amount: Money; savingsChange: Money; capitalChange: Money; savings: Money; outstanding: Money
}
export interface Balances { savings: Money; outstanding: Money }
export interface Statement extends Page<StatementRow> { opening: Balances; closing: Balances }

// ───────────── Before the app

export type RecordKind = 'CONTRIBUTION' | 'LOAN' | 'REPAYMENT' | 'OPENING_SAVINGS' | 'OPENING_CASH'
export type RecordStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'REVERSED'
export interface Impact { savingsBefore: Money | null; savingsAfter: Money | null; loanOutstanding: Money | null; interestOutstanding: Money | null; cashChange: Money; loanStatus: 'ACTIVE' | 'REPAID' | null }
export interface PastRecord {
  id: string; kind: RecordKind; status: RecordStatus; member: Person | null; occurredOn: string; period: string | null; amount: Money; currency: 'USD'; method: Method | 'UNKNOWN'
  originalRef: string | null; evidence: string | null; note: string | null; reason: string; missing: string[]; interest: Money
  loan: { dueOn: string | null; rateBps: number | null; interest: Money; interestPaid: Money; interestPaidOn: string | null; companyInterestDue: Money; repaidUndated: Money; repayments: { on: string; amount: Money; originalRef: string | null }[]; dates: string[] } | null
  loanRef: { id: string; reference: string | null } | null; importId: string | null; row: number | null; failure: string | null
  preparedBy: Person | null; decidedBy: Person | null; decidedAt: string | null; decision: string | null; createdAt: string
  can: { decide: boolean; cancel: boolean; reverse: boolean }
  impact?: Impact | null; problem?: { code: string; details: Record<string, unknown> } | null
}
export interface HistoryStatus { cutoverOn: string | null; waiting: number; expectedCash: Money; countedCash: Money; difference: Money; earnings: Money }
export type ImportKind = 'CONTRIBUTION' | 'LOAN' | 'REPAYMENT'
export interface PastImport {
  id: string; kind: ImportKind; fileName: string; months: { from: string; to: string; members: number } | null; debts: { members: number } | null; rows: number; total: Money; currency: 'USD'; preparedBy: Person | null; createdAt: string
  counts: Record<'pending' | 'approved' | 'rejected' | 'cancelled' | 'reversed' | 'failed', number>; can: { decide: boolean; cancel: boolean }
}
export interface ImportPreview { rows: number; valid: number; total: Money; errors: { row: number; column: string | null; code: string; details?: Record<string, unknown> }[]; errorCount: number; already: boolean }

// ───────────── Dates everybody works towards

export type DateState = 'PLANNED' | 'SOON' | 'PAST' | 'CANCELLED'
export type ReceiverState = 'TO_ASK' | 'ASKED' | 'APPROVED' | 'RECEIVED' | 'HAS_LOAN'
export interface DateHead { id: string; day: string; daysLeft: number; contribution: Money | null; note: string | null; remindOn: string; state: DateState; receiverCount: number }
export interface Receiver { member: Person | null; amount: Money; state: ReceiverState; loan: { id: string; reference: string; amount: Money } | null; interest: Money | null }
export interface DateDetail extends DateHead {
  from: string; available: Money | null
  contributions: { received: Money; missing: Money | null; done: number; count: number; items: { member: Person; paid: Money; missing: Money | null }[] }
  repayments: { missing: Money; done: number; count: number; items: { member: Person | null; loan: { id: string; reference: string }; amount: Money; dueOn: string | null; overdue: boolean; done: boolean }[] }
  receivers: { toHandOver: Money; done: number; count: number; items: Receiver[] }
}
type Count = { done: number; count: number }
export interface NextForStaff extends DateHead { available: Money | null; contributions: Count; repayments: Count; receivers: Count }
/** The reader's own part in the next date. */
export interface MyDate {
  day: string; daysLeft: number; state: DateState; contribution: Money | null; note: string | null; paid: Money | null; missing: Money | null
  repayments: { loan: { id: string; reference: string }; amount: Money; dueOn: string | null }[]
  receive: { amount: Money; state: ReceiverState; interest: Money | null; loanId: string | null } | null
}
export interface MonthsPicture { members: (Person & { role: Role })[]; taken: { memberId: string; month: string; amount: Money; pending: boolean }[] }
export interface MonthsPreview { lines: number; valid: number; total: Money; members: number; errorCount: number; errors: { memberId: string; month: string; code: string; details?: Record<string, unknown> }[] }

// ───────────── What several people still owed before the app
export interface DebtsPicture { members: (Person & { known: Money | null; pending: boolean })[] }
export interface DebtsPreview { members: number; valid: number; total: Money; errorCount: number; errors: { memberId: string; code: string; details?: Record<string, unknown> }[] }

// ───────────── Where the money is

export interface CashCount {
  id: string; counted: Money; expected: Money; gap: Money; note: string | null; state: 'EXACT' | 'GAP' | 'CORRECTED'
  countedBy: Person | null; correctedBy: Person | null; correctedAt: string | null; reason: string | null; createdAt: string
}
export interface CashPicture {
  inHand: Money; mobileMoney: Money; bank: Money; cash: Money; reserved: Money; companyHeld: Money; available: Money; lent: Money; borrowers: number; late: Money; together: Money
  coming: { day: string; amount: Money; people: number }[]
  forecast: { dateId: string; day: string; contributions: Money; repayments: Money; handOver: Money; receivers: number; after: Money } | null
  lastCount: CashCount | null
  loans: { id: string; reference: string; member: Person | null; amount: Money; left: Money; nextDueOn: string | null; nextAmount: Money; overdue: boolean; origin: Origin; paidParts: number | null; parts: number | null; needsDates: boolean }[]
}

// ───────────── Announcements

export type AnnouncementKind = 'RECEIVERS' | 'RECEIVED' | 'GENERAL'
/** `mine` is the reader's own amount. Nobody ever receives somebody else's. */
export interface Announcement {
  id: string; kind: AnnouncementKind; title: string | null; message: string | null; by: string | null; createdAt: string; canWithdraw: boolean
  date: { day: string; daysLeft: number; cancelled: boolean } | null
  receivers: { names: string[]; total: Money | null; mine: Money | null } | null
  received: { from: string; total: Money; contributions: Money; repayments: Money; people: number; mine: Money | null } | null
}
