import { CertificateEvent } from "./certificate.types";
export declare class CertificateEventStore {
    save(event: CertificateEvent): Promise<void>;
}
