export function calculateBillSplit(total: number) {
    if (!Number.isFinite(total) || total < 0) return null;

    const nonGiftCardOwner = (total - 150) / 5;
    const giftCardOwner = nonGiftCardOwner + 50;
    return { nonGiftCardOwner, giftCardOwner };
}
