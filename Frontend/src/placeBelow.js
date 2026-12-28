// Where a panel goes that a button opens.
export function placeBelow(button) {
  const { bottom, left } = button.getBoundingClientRect();
  return { top: Math.round(bottom + 4), left: Math.round(left) };
}
