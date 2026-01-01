export function approvalLabel(item) {
  const words = item.ask || item.title || item.short;
  if (!item.approval_no || !item.ask) return words;
  return `${item.kind === 'yes' ? 'Approval' : 'Request'} ${item.approval_no}: ${words}`;
}
