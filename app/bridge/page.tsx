import type { Metadata } from "next";
import BridgeView from "./view";

export const metadata: Metadata = { title: "Bridge" };

export default function BridgePage() {
  return <BridgeView />;
}
