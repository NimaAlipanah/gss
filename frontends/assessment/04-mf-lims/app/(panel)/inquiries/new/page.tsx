"use client";

import { Suspense } from "react";
import { InquiryForm } from "@/components/inquiry-form";
import { Loading } from "@/components/ui";

export default function NewInquiry() {
  return (
    <Suspense fallback={<Loading />}>
      <InquiryForm mode="applicant" />
    </Suspense>
  );
}
