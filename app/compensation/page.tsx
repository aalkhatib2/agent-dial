import type { Metadata } from "next";
import CompensationView from "./view";

export const metadata: Metadata = { title: "Compensation" };

export default function CompensationPage() {
  return <CompensationView />;
}
