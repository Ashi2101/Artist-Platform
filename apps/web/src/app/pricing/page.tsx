"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../contexts/AuthContext";
import {
  listPlans,
  getMySubscriptions,
  subscribeToPlan,
  type Plan,
  type UserSubscription,
} from "../lib/subscription";
import { ApiClientError } from "../lib/api";

export default function PricingPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [mySubs, setMySubs] = useState<UserSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      listPlans(),
      token && user ? getMySubscriptions(token) : Promise.resolve({ items: [] }),
    ])
      .then(([p, s]) => {
        setPlans(p.items);
        setMySubs(s.items);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Load failed"))
      .finally(() => setLoading(false));
  }, [token, user]);

    const handleSubscribe = async (planId: string, planName: string, price: string | null) => {
    if (!token) {
      router.push("/login");
      return;
    }
    const isFree = !price || price === "0";

    if (!isFree) {
      // Paid plan → go to payment page
      router.push(`/payment/${planId}`);
      return;
    }

    // Free plan → direct subscribe
    setBusyPlan(planId);
    setError(null);
    setSuccess(null);
    try {
      const sub = await subscribeToPlan(token, planId);
      setSuccess(
        sub.status === "active"
          ? `${planName} plan activated! Credits added to your account.`
          : `${planName} subscription created (pending admin verification).`,
      );
      const fresh = await getMySubscriptions(token);
      setMySubs(fresh.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Subscribe failed");
    } finally {
      setBusyPlan(null);
    }
  };

  const hasActive = (planId: string) =>
    mySubs.some((s) => s.plan.id === planId && s.status === "active");

  const hasPending = (planId: string) =>
    mySubs.some((s) => s.plan.id === planId && s.status === "pending");

  if (loading || isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-5xl mx-auto w-full">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold mb-3">Choose your plan</h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Credits let you unlock contact details of profile owners.
          </p>
        </div>

        {error && (
          <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300 mb-6">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 px-3 py-2 text-sm text-green-700 dark:text-green-300 mb-6">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const active = hasActive(plan.id);
            const pending = hasPending(plan.id);
            const isFree = plan.price === "0";
            return (
              <div
                key={plan.id}
                className={`rounded-lg border p-6 bg-white dark:bg-zinc-900 flex flex-col ${
                  isFree
                    ? "border-zinc-200 dark:border-zinc-800"
                    : "border-zinc-400 dark:border-zinc-600 shadow-sm"
                }`}
              >
                <h2 className="text-xl font-semibold">{plan.name}</h2>
                <p className="text-sm text-zinc-500 mt-1 mb-4 min-h-[40px]">
                  {plan.description}
                </p>

                <div className="mb-4">
                  <span className="text-3xl font-bold">
                    {isFree ? "Free" : `₹${plan.price}`}
                  </span>
                  {plan.duration && !isFree && (
                    <span className="text-sm text-zinc-500 ml-1">
                      / {plan.duration}
                    </span>
                  )}
                </div>

                <ul className="text-sm space-y-2 mb-6 flex-1">
                  <li className="flex items-start gap-2">
                    <span className="text-green-600">✓</span>
                    <span>{plan.credits} contact unlocks</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-green-600">✓</span>
                    <span>Browse all profiles</span>
                  </li>
                  {!isFree && (
                    <li className="flex items-start gap-2">
                      <span className="text-green-600">✓</span>
                      <span>Extended validity</span>
                    </li>
                  )}
                </ul>

                {active ? (
                  <div className="text-center text-sm font-medium py-2.5 rounded bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300">
                    ✓ Active
                  </div>
                ) : pending ? (
                  <div className="text-center text-sm font-medium py-2.5 rounded bg-yellow-50 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-300">
                    Pending verification
                  </div>
                ) : (
                  <button
                    onClick={() => handleSubscribe(plan.id, plan.name, plan.price)}
                    disabled={busyPlan === plan.id}
                    className={`rounded py-2.5 text-sm font-medium disabled:opacity-50 ${
                      isFree
                        ? "border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        : "bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                    }`}
                  >
                    {busyPlan === plan.id
                      ? "Processing…"
                      : token
                        ? "Subscribe"
                        : "Sign in to subscribe"}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {user && (
          <div className="mt-10 text-center">
            <Link href="/credits" className="text-sm underline">
              View my credits & history →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}