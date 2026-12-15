import type { Metadata } from "next";
import DialerView from "./view";

export const metadata: Metadata = { title: "Dialer" };

export default function DialerPage() {
  return <DialerView />;
}
