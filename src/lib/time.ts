export function parseDuration(durationStr: string) {
  const regex = /^(\d+)(ms|s|m|h)$/;
  const match = durationStr.match(regex);
  if(!match) return;

  const value = parseInt(match[1], 10);
  const unit = match[2];
  switch(unit) {
    case "ms":
      return value;
    case "s":
      return value * 1000;
    case "m":
      return 60 * value * 1000;
    case "h":
      return 60 * 60 * value * 1000;
    default:
      return;
  }
}

