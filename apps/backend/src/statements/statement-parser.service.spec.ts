import { StatementParserService } from './statement-parser.service';

describe('StatementParserService', () => {
  let parser: StatementParserService;

  beforeEach(() => {
    parser = new StatementParserService();
  });

  it('extracts dates, descriptions, amounts, debit/credit types and categories from bank statement text', () => {
    const sampleText = `
      ACCOUNT STATEMENT - DEC 2026
      Opening Balance 2,500.00
      2026-12-01 Northstar Payroll Direct Deposit +5,800.00 CR
      2026-12-02 Harborview Apartments Rent -1,850.00 DR
      12/04/2026 Trader Joe's Market $245.60
      12/06/2026 Spotify Family Subscription (16.99)
      Ending Balance 6,187.41
    `;

    const parsed = parser.parseText(sampleText);
    expect(parsed).toHaveLength(4);

    expect(parsed[0]).toMatchObject({
      date: '2026-12-01',
      type: 'INCOME',
      category: 'SALARY',
      amount: 5800,
    });
    expect(parsed[1]).toMatchObject({
      date: '2026-12-02',
      type: 'EXPENSE',
      category: 'RENT',
      amount: 1850,
    });
    expect(parsed[2]).toMatchObject({
      date: '2026-12-04',
      type: 'EXPENSE',
      category: 'GROCERIES',
      amount: 245.6,
    });
    expect(parsed[3]).toMatchObject({
      date: '2026-12-06',
      type: 'EXPENSE',
      category: 'SUBSCRIPTIONS',
      amount: 16.99,
    });
  });

  it('parses Indian bank statement formats with serial numbers, DD-MM-YYYY, and running balance columns', () => {
    const iciciStyle = `
      1 14-12-2026 14-12-2026 UPI/SWIGGY/123456 450.00 0.00 24,550.00
      2 15/12/2026 NEFT-ACME SALARY CREDIT 0.00 45,000.00 69,550.00
      3 16-Dec-2026 UPI/BIGBASKET/GROCERY 1,250.50 68,299.50
    `;
    const parsed = parser.parseText(iciciStyle);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toMatchObject({ date: '2026-12-14', type: 'EXPENSE', category: 'DINING', amount: 450 });
    expect(parsed[1]).toMatchObject({ date: '2026-12-15', type: 'INCOME', category: 'SALARY', amount: 45000 });
    expect(parsed[2]).toMatchObject({ date: '2026-12-16', type: 'EXPENSE', category: 'GROCERIES', amount: 1250.5 });
  });

  it('parses multi-line ICICI OpTransactionHistory PDF text with DD.MM.YYYY and running balance delta', () => {
    const iciciMultiLine = `
      S No. Transaction Date Cheque Number Transaction Remarks Withdrawal Amount (INR) Deposit Amount (INR) Balance (INR)
      1 18.11.2026 NIKHAR GIF
      UPI/NIKHAR GIF/XX67bn@ptys/UPI/YES BANK
      L/632253703168/ICIdd7e234137304af39b3296273
      10.00 20453.79
      2 18.11.2026 Zepto
      UPI/Zepto/XXpayu@mairtel/UPI/AIRTEL
      197.00 20256.79
      64 12.12.2026 Shivam Sha
      UPI/Shivam Sha/XX2979@upi/NO REMARK/State
      1.00 466.62
      65 12.12.2026 Shivam Sha
      UPI/Shivam Sha/XX2979@upi/NO REMARK/State
      10000.00 10466.62
      66 12.12.2026 Self
      BIL/INFT/FLG2360192/CC BillPay-4007/Self 7240.37 3226.25
    `;
    const parsed = parser.parseText(iciciMultiLine);
    expect(parsed).toHaveLength(5);
    expect(parsed[0]).toMatchObject({ date: '2026-11-18', type: 'EXPENSE', amount: 10 });
    expect(parsed[1]).toMatchObject({ date: '2026-11-18', type: 'EXPENSE', category: 'GROCERIES', amount: 197 });
    expect(parsed[3]).toMatchObject({ date: '2026-12-12', type: 'INCOME', amount: 10000 });
    expect(parsed[4]).toMatchObject({ date: '2026-12-12', type: 'EXPENSE', category: 'DEBT_REPAYMENT', amount: 7240.37 });
  });

  it('handles opening balance row-0 delta, DD-MMM-YY dates, and section headers (Chase/HDFC style)', () => {
    const mixedFormat = `
      Opening Balance 1,000.00
      18-Dec-26 TRANSFER FROM SAVINGS 500.00 1,500.00
      DEPOSITS AND OTHER CREDITS
      12/19/2026 CLIENT PAYMENT WIRE 2,200.00
      WITHDRAWALS AND OTHER DEBITS
      12/20/2026 WHOLE FOODS MARKET 140.25
    `;
    const parsed = parser.parseText(mixedFormat);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toMatchObject({ date: '2026-12-18', type: 'INCOME', amount: 500 });
    expect(parsed[1]).toMatchObject({ date: '2026-12-19', type: 'INCOME', amount: 2200 });
    expect(parsed[2]).toMatchObject({ date: '2026-12-20', type: 'EXPENSE', category: 'GROCERIES', amount: 140.25 });
  });

  it('returns empty list for unparseable or image-only blank text without inventing rows', () => {
    expect(parser.parseText('')).toEqual([]);
    expect(parser.parseText('Scanned Image Page 1')).toEqual([]);
  });
});
