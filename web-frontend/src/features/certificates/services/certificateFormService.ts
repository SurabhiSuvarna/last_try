interface CustomField {
  label: string;
  value: string;
}

interface BuildCertificatePayloadParams {
  title: string;
  recipient: string;
  description: string;
  claimType: string;
  customFields: CustomField[];
}

export function buildCertificatePayload(params: BuildCertificatePayloadParams) {
  return {
    content: params.description || "",
    title: params.title,
    category: params.claimType || "Certificate",
    description: params.description || "",
    recipientType: "Individual",
    recipientId: params.recipient,
    certificateDetails: params.customFields
      .map((field) => ({
        label: field.label.trim(),
        value: field.value.trim(),
      }))
      .filter((field) => field.label && field.value),
  };
}
