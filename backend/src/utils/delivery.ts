export const calculateDeliveryFee = (distanceMeters: number) => {
  const distanceUnits = Math.max(1, Math.ceil(distanceMeters / 500));
  return 5000 + distanceUnits * 1200;
};
