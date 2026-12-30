export function isInputField(tagName: string): boolean {
  return tagName.search(/(input|select|textarea)/i) > -1;
}
