import { tokenFromInput } from '../../features/shared/session-token';

describe('tokenFromInput', () => {
  it('takes a bare token as it is', () => {
    expect(tokenFromInput('  abc123 ')).toBe('abc123');
  });

  it('takes the sessionToken from a pasted session URL', () => {
    expect(tokenFromInput('https://dev.agents.leanscope.ai/?sessionToken=tok-1&theme=x')).toBe('tok-1');
  });

  it('is empty for a URL without a token', () => {
    expect(tokenFromInput('https://dev.agents.leanscope.ai/')).toBe('');
  });
});
