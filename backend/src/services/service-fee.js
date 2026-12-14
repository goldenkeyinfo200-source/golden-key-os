// Preserve explicitly agreed fees (including zero); otherwise recalculate on approval.
export function resolveApprovedFee(caseItem, approvedAmount) {
  const serviceFeePercent = Number(caseItem.serviceFeePercent ?? 4.5);
  const auto = Math.round(Number(approvedAmount) * serviceFeePercent / 100);
  const manual = caseItem.serviceFee != null && (caseItem.serviceFeeAutoAmount == null || Number(caseItem.serviceFee) !== Number(caseItem.serviceFeeAutoAmount));
  return { serviceFeePercent, serviceFeeAutoAmount: manual ? null : auto, serviceFee: manual ? Number(caseItem.serviceFee) : auto };
}
