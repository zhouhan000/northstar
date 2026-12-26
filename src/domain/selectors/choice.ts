export function pickChoice(options: string[], random = Math.random) {
  const choices = [
    ...new Set(options.map((item) => item.trim()).filter(Boolean)),
  ];
  return choices.length < 2
    ? null
    : choices[Math.floor(random() * choices.length)];
}
