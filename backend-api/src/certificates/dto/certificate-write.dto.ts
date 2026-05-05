export class IssueCertificateDto {
  commitmentHash: string;
  wrapped_key?: string;
}

export class CertificateRegistrationResponseDto {
  accepted: boolean;
  commitmentHash: string;
}
  
