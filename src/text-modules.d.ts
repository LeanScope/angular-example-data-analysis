// Files imported as text (`import x from './file.svg' with { loader: 'text' }`), e.g. a brand's
// busy line in the specs.
declare module '*.svg' {
  const content: string;
  export default content;
}
