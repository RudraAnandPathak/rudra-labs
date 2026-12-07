"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AppIndex() {
  const router = useRouter();
  useEffect(() => router.replace("/app/dashboard/"), [router]);
  return <p className="text-sm text-muted">Opening the dashboard…</p>;
}
