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

  it('returns empty list for unparseable or image-only blank text without inventing rows', () => {
    expect(parser.parseText('')).toEqual([]);
    expect(parser.parseText('Scanned Image Page 1')).toEqual([]);
  });
});
