import { redactEmail, redactName, scrubEmails, scrubForLog } from './redact';

describe('redact', () => {
  describe('redactName', () => {
    it('keeps three characters of each name part', () => {
      expect(redactName('Harold Putman')).toBe('Har_ Put_');
    });

    it('handles short names and extra whitespace', () => {
      expect(redactName('  Al   Li ')).toBe('Al_ Li_');
    });

    it('returns an empty string for an empty name', () => {
      expect(redactName('')).toBe('');
    });
  });

  describe('redactEmail', () => {
    it('drops the last three characters before the @', () => {
      expect(redactEmail('h.putman@ieee.org')).toBe('h.put_@ieee.org');
    });

    it('handles local parts of three characters or fewer', () => {
      expect(redactEmail('abc@x.com')).toBe('_@x.com');
      expect(redactEmail('ab@x.com')).toBe('_@x.com');
    });

    it('does not leak a value without an @', () => {
      expect(redactEmail('not-an-email')).toBe('_');
    });
  });

  describe('scrubEmails', () => {
    it('redacts emails embedded in text', () => {
      expect(
        scrubEmails('Rejected jane.doe@gmail.com and h.putman@ieee.org.')
      ).toBe('Rejected jane._@gmail.com and h.put_@ieee.org.');
    });

    it('leaves text without emails untouched', () => {
      expect(scrubEmails('Failed to send email')).toBe('Failed to send email');
    });
  });

  describe('scrubForLog', () => {
    it('serializes objects and redacts embedded emails', () => {
      expect(
        scrubForLog({
          code: 'invalid_parameter',
          message: 'Invalid email jane.doe@gmail.com',
        })
      ).toBe(
        '{"code":"invalid_parameter","message":"Invalid email jane._@gmail.com"}'
      );
    });

    it('redacts emails in plain strings', () => {
      expect(scrubForLog('bounced: h.putman@ieee.org')).toBe(
        'bounced: h.put_@ieee.org'
      );
    });

    it('handles undefined without throwing', () => {
      expect(scrubForLog(undefined)).toBe('undefined');
    });
  });
});
