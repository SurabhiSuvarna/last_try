"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateEventStore = void 0;
class CertificateEventStore {
    async save(event) {
        console.log("[CERT EVENT]", {
            ...event,
            certificateId: event.certificateId.toString(),
        });
    }
}
exports.CertificateEventStore = CertificateEventStore;
