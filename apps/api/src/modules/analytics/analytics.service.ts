import type { DashboardDto, DashboardRange, Role } from '@ember-olive/shared';
import { addDays, startOfRestaurantDay, toRestaurantDate } from '../../lib/time.js';
import { analyticsRepository } from './analytics.repository.js';

const RANGE_DAYS: Record<DashboardRange, number> = { today: 1, '7d': 7, '30d': 30 };

export const analyticsService = {
  /**
   * Builds the operations dashboard. Staff see operational numbers; financial figures
   * (revenue and average order value) are only sent to administrators.
   */
  async dashboard(range: DashboardRange, role: Role, now = new Date()): Promise<DashboardDto> {
    const todayStart = startOfRestaurantDay(now);
    const days = RANGE_DAYS[range];
    const from = addDays(todayStart, -(days - 1));
    const canSeeRevenue = role === 'ADMIN';

    const [live, totals, byDay, distribution, popular, activity] = await Promise.all([
      analyticsRepository.liveCounts(todayStart),
      analyticsRepository.rangeTotals(from),
      analyticsRepository.ordersByDay(from),
      analyticsRepository.statusDistribution(from),
      analyticsRepository.popularDishes(from),
      analyticsRepository.recentActivity(),
    ]);

    // One entry per day, including days without orders, so charts have no gaps.
    const byDate = new Map(byDay.map((row) => [row.date, row]));
    const ordersByDay = Array.from({ length: days }, (_, index) => {
      const date = toRestaurantDate(addDays(from, index));
      const row = byDate.get(date);
      return {
        date,
        orders: row?.orders ?? 0,
        revenueMinor: canSeeRevenue ? (row?.revenueMinor ?? 0) : null,
      };
    });

    return {
      range,
      generatedAt: now.toISOString(),
      kpis: {
        ...live,
        completedInRange: totals.completed,
        cancelledInRange: totals.cancelled,
        ordersInRange: totals.orders,
        revenueInRangeMinor: canSeeRevenue ? totals.revenueMinor : null,
        averageOrderValueMinor:
          canSeeRevenue && totals.completed > 0
            ? Math.round(totals.revenueMinor / totals.completed)
            : canSeeRevenue
              ? 0
              : null,
      },
      ordersByDay,
      statusDistribution: distribution,
      popularDishes: popular,
      recentActivity: activity,
    };
  },
};
