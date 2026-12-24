const HUES = 8;

export function hueOf(name: string): number {
  let sum = 0;

  for (const character of name) sum += character.charCodeAt(0);

  return (sum % HUES) + 1;
}
