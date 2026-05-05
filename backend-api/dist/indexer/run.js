"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv = require("dotenv");
dotenv.config({ path: ".env" });
const certificate_indexer_1 = require("./certificate.indexer");
(0, certificate_indexer_1.startCertificateIndexer)().catch((err) => {
    console.error("[INDEXER FATAL]", err);
    process.exit(1);
});
