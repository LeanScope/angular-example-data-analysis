import { BUILT_IN_EXAMPLES, mergeExamples, parseExamples } from './examples.service';

describe('sample questions', () => {
  it('reads the messages of the data server resource', () => {
    const text = JSON.stringify({ $ref: 'leanscope:facet/x', examples: [{ message: ' Wie alt sind die Befragten? ' }, { message: 3 }, {}] });
    expect(parseExamples(text)).toEqual(['Wie alt sind die Befragten?']);
  });

  it('gives no examples for unreadable content', () => {
    expect(parseExamples('')).toEqual([]);
    expect(parseExamples('{"other": true}')).toEqual([]);
  });

  it('puts project examples first and drops duplicates', () => {
    const merged = mergeExamples(['Neue Frage', BUILT_IN_EXAMPLES[0].text.toUpperCase()]);
    expect(merged[0]).toEqual({ icon: 'message', text: 'Neue Frage' });
    expect(merged).toHaveLength(1 + BUILT_IN_EXAMPLES.length);
  });
});
