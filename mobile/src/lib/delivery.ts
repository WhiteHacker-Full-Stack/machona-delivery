export const formatDistance = (distanceMeters: number | null) => {
  if (distanceMeters === null) {
    return '-';
  }

  if (distanceMeters < 1000) {
    return `${distanceMeters} m`;
  }

  return `${(distanceMeters / 1000).toFixed(1)} km`;
};

export const calculateDeliveryFee = (distanceMeters: number) => {
  const distanceUnits = Math.max(1, Math.ceil(distanceMeters / 500));
  return 5000 + distanceUnits * 1200;
};

export const formatPrice = (amount: number) =>
  `${new Intl.NumberFormat('uz-UZ').format(amount)} so'm`;
