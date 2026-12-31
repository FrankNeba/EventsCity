import type { FeeMode } from "@prisma/client";

/**
 * EventsCity Fee Engine (Cameroon Market)
 *
 * Payment processor (PayUnit MoMo/OM) cost: 5% of gross amount charged.
 * Standard EventsCity platform markup: 3% (capped at 2,500 XAF per ticket).
 * Organization Pro (10,000 XAF/mo) discounted markup: 1.5% (capped at 1,500 XAF per ticket).
 */
export const GATEWAY_FEE_RATE = 0.05;
export const STANDARD_PLATFORM_RATE = 0.03;
export const ORG_PRO_PLATFORM_RATE = 0.015;
export const STANDARD_PLATFORM_CAP_PER_TICKET = 2500;
export const ORG_PRO_PLATFORM_CAP_PER_TICKET = 1500;

export interface TicketFeeBreakdown {
  ticketSubtotal: number; // Face value organizer set (unitPrice * quantity)
  grossCharge: number; // Total amount charged to buyer via PayUnit
  buyerServiceFee: number; // Extra fee shown to buyer (0 if ORGANIZER_ABSORBS)
  gatewayFee: number; // 5% payment processor cost
  platformFee: number; // EventsCity net margin
  totalFees: number; // gatewayFee + platformFee
  netOrganizerAmount: number; // Amount credited to organizer's Event Balance
  feeMode: FeeMode;
  effectiveTotalRatePct: number;
  platformRatePct: number;
  gatewayRatePct: number;
}

export function calculateTicketFees(params: {
  unitPrice: number;
  quantity: number;
  feeMode: FeeMode;
  isOrgPro?: boolean;
}): TicketFeeBreakdown {
  const unitPrice = Math.max(0, Math.round(params.unitPrice));
  const quantity = Math.max(1, Math.floor(params.quantity));
  const ticketSubtotal = unitPrice * quantity;

  if (ticketSubtotal === 0) {
    return {
      ticketSubtotal: 0,
      grossCharge: 0,
      buyerServiceFee: 0,
      gatewayFee: 0,
      platformFee: 0,
      totalFees: 0,
      netOrganizerAmount: 0,
      feeMode: params.feeMode,
      effectiveTotalRatePct: 0,
      platformRatePct: 0,
      gatewayRatePct: 5,
    };
  }

  const platformRate = params.isOrgPro ? ORG_PRO_PLATFORM_RATE : STANDARD_PLATFORM_RATE;
  const platformCapPerTicket = params.isOrgPro
    ? ORG_PRO_PLATFORM_CAP_PER_TICKET
    : STANDARD_PLATFORM_CAP_PER_TICKET;

  // Platform fee capped per ticket so high-value VIP tables remain affordable
  const rawPlatformPerTicket = Math.round(unitPrice * platformRate);
  const platformPerTicket = Math.min(rawPlatformPerTicket, platformCapPerTicket);
  const platformFee = platformPerTicket * quantity;

  if (params.feeMode === "BUYER_PAYS") {
    // Gross-up so that after the 5% payment processor takes its cut of grossCharge,
    // organizer keeps 100% of ticketSubtotal AND EventsCity retains platformFee.
    // grossCharge * (1 - 0.05) = ticketSubtotal + platformFee
    const grossCharge = Math.ceil((ticketSubtotal + platformFee) / (1 - GATEWAY_FEE_RATE));
    const gatewayFee = Math.round(grossCharge * GATEWAY_FEE_RATE);
    const actualPlatformFee = Math.max(0, grossCharge - ticketSubtotal - gatewayFee);
    const buyerServiceFee = grossCharge - ticketSubtotal;

    return {
      ticketSubtotal,
      grossCharge,
      buyerServiceFee,
      gatewayFee,
      platformFee: actualPlatformFee,
      totalFees: gatewayFee + actualPlatformFee,
      netOrganizerAmount: ticketSubtotal, // Organizer keeps 100% of face value
      feeMode: "BUYER_PAYS",
      effectiveTotalRatePct: Number(((buyerServiceFee / ticketSubtotal) * 100).toFixed(1)),
      platformRatePct: Number((platformRate * 100).toFixed(1)),
      gatewayRatePct: 5,
    };
  }

  // ORGANIZER_ABSORBS: buyer pays exact face value (ticketSubtotal)
  const grossCharge = ticketSubtotal;
  const gatewayFee = Math.round(grossCharge * GATEWAY_FEE_RATE);
  const totalFees = Math.min(grossCharge, gatewayFee + platformFee);
  const netOrganizerAmount = Math.max(0, grossCharge - totalFees);

  return {
    ticketSubtotal,
    grossCharge,
    buyerServiceFee: 0,
    gatewayFee,
    platformFee: Math.max(0, totalFees - gatewayFee),
    totalFees,
    netOrganizerAmount,
    feeMode: "ORGANIZER_ABSORBS",
    effectiveTotalRatePct: Number(((totalFees / ticketSubtotal) * 100).toFixed(1)),
    platformRatePct: Number((platformRate * 100).toFixed(1)),
    gatewayRatePct: 5,
  };
}
