"use client";
import { useParams } from "next/navigation";
import { InquiryView } from "@/components/inquiry-view";
export default function Page() {
  const params = useParams<{ id: string }>();
  return <InquiryView id={params.id} />;
}
