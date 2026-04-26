import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { runConvexMutation, runConvexQuery } from '@/lib/convexClient';
import type { MealOrder, OrderStatus } from '@/types';

type CreateOrderInput = {
  foodId: string;
  foodName: string;
  priceLabel: string;
  initialStatus: OrderStatus;
  claimCode?: string;
};

type OrderContextValue = {
  orders: MealOrder[];
  loadingOrders: boolean;
  createOrder: (input: CreateOrderInput) => Promise<MealOrder>;
  findOrderByFoodId: (foodId: string) => MealOrder | undefined;
  getOrderById: (orderId: string) => MealOrder | undefined;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
};

const OrderContext = createContext<OrderContextValue | undefined>(undefined);

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState<MealOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  useEffect(() => {
    let mounted = true;

    (async () => {
      if (!user?._id) {
        if (mounted) {
          setOrders([]);
          setLoadingOrders(false);
        }
        return;
      }

      setLoadingOrders(true);
      try {
        const fetched = await runConvexQuery('orders:listByUser', { userId: user._id });
        const parsed = (fetched as any[]).map((item) => ({
          id: item._id,
          foodId: item.foodId,
          foodName: item.foodName,
          priceLabel: item.priceLabel,
          status: item.status,
          claimCode: item.claimCode,
          createdAt: item.createdAt,
        })) as MealOrder[];
        if (mounted) {
          setOrders(parsed.sort((a, b) => b.createdAt - a.createdAt));
        }
      } catch {
        if (mounted) {
          setOrders([]);
        }
      } finally {
        if (mounted) {
          setLoadingOrders(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [user?._id]);

  const persist = useCallback(async (nextOrders: MealOrder[]) => {
    setOrders(nextOrders);
  }, []);

  const createOrder = useCallback(async (input: CreateOrderInput) => {
    if (!user?._id) {
      throw new Error('User tidak ditemukan.');
    }
    const existing = orders.find((order) => order.foodId === input.foodId && order.status !== 'completed');
    if (existing) {
      return existing;
    }

    const created = await runConvexMutation('orders:create', {
      userId: user._id,
      foodId: input.foodId,
      foodName: input.foodName,
      priceLabel: input.priceLabel,
      initialStatus: input.initialStatus,
      claimCode: input.claimCode,
    }) as any;

    const nextOrder: MealOrder = {
      id: created._id,
      foodId: created.foodId,
      foodName: created.foodName,
      priceLabel: created.priceLabel,
      status: created.status,
      claimCode: created.claimCode,
      createdAt: created.createdAt,
    };

    const nextOrders = [nextOrder, ...orders];
    await persist(nextOrders);
    return nextOrder;
  }, [orders, persist, user?._id]);

  const getOrderById = useCallback((orderId: string) => {
    return orders.find((order) => order.id === orderId);
  }, [orders]);

  const findOrderByFoodId = useCallback((foodId: string) => {
    return orders.find((order) => order.foodId === foodId && order.status !== 'completed');
  }, [orders]);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    await runConvexMutation('orders:updateStatus', { orderId, status });
    const nextOrders = orders.map((order) => (order.id === orderId ? { ...order, status } : order));
    await persist(nextOrders);
  }, [orders, persist]);

  const deleteOrder = useCallback(async (orderId: string) => {
    const nextOrders = orders.filter((order) => order.id !== orderId);
    await persist(nextOrders);
  }, [orders, persist]);

  const value = useMemo(
    () => ({
      orders,
      loadingOrders,
      createOrder,
      findOrderByFoodId,
      getOrderById,
      updateOrderStatus,
      deleteOrder,
    }),
    [orders, loadingOrders, createOrder, findOrderByFoodId, getOrderById, updateOrderStatus, deleteOrder],
  );

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error('useOrders must be used within OrderProvider');
  }
  return context;
}
