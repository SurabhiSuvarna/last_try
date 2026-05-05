"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startCertificateIndexer = startCertificateIndexer;
const ethers_1 = require("ethers");
const certificate_store_1 = require("./certificate.store");
const path = require("path");
const fs = require("fs");
const CertificateRegistryAbi = require("../ethereum/abis/CertificateRegistry.json");
function loadConfig() {
    const configPath = path.join(process.cwd(), 'config', 'sepolia.json');
    const configData = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(configData);
}
const config = loadConfig();
const { rpcUrl, contracts } = config;
const { address: registryAddress, deployBlock, } = contracts.CertificateRegistry;
const LOG_CHUNK_SIZE = 1000;
async function startCertificateIndexer() {
    console.log("[INDEXER:BOOT]");
    console.log("  pid        :", process.pid);
    console.log("  rpc        :", rpcUrl);
    console.log("  registry   :", registryAddress);
    const provider = new ethers_1.JsonRpcProvider(rpcUrl);
    const store = new certificate_store_1.CertificateEventStore();
    const registry = new ethers_1.Contract(registryAddress, CertificateRegistryAbi, provider);
    const issuedEvent = registry.interface.getEvent("CertificateIssued");
    if (issuedEvent) {
        console.log("[INDEXER:ABI]");
        console.log("  CertificateIssued inputs:", issuedEvent.inputs.map((i) => i.type));
    }
    console.log("[INDEXER] listener started");
    let lastProcessedBlock = deployBlock - 1;
    console.log("[INDEXER:STATE]");
    console.log("  startBlock :", lastProcessedBlock);
    async function processLogs(fromBlock, toBlock) {
        for (let start = fromBlock; start <= toBlock; start += LOG_CHUNK_SIZE) {
            const end = Math.min(start + LOG_CHUNK_SIZE - 1, toBlock);
            console.log("[INDEXER:REPLAY]");
            console.log("  chunk      :", `${start} → ${end}`);
            const logs = await provider.getLogs({
                address: registryAddress,
                fromBlock: start,
                toBlock: end,
            });
            for (const log of logs) {
                await processLog(log);
            }
        }
    }
    async function processLog(log) {
        const parsed = registry.interface.parseLog({
            topics: log.topics,
            data: log.data,
        });
        if (!parsed)
            return;
        const block = await provider.getBlock(log.blockNumber);
        if (!block) {
            console.error("[INDEXER:ERROR]");
            console.error("  block lookup failed:", log.blockNumber);
            return;
        }
        const baseRecord = {
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
            timestamp: block.timestamp,
        };
        switch (parsed.name) {
            case "CertificateIssued": {
                const record = {
                    ...baseRecord,
                    certificateId: parsed.args.certificateId,
                    type: "ISSUED",
                    commitmentHash: parsed.args.commitmentHash,
                    actor: parsed.args.issuer,
                };
                console.log("[INDEXER:EVENT] CertificateIssued");
                console.log("  certId     :", record.certificateId.toString());
                console.log("  tx         :", record.txHash);
                console.log("  block      :", record.blockNumber);
                console.log("  actor      :", record.actor);
                console.log("  hash       :", record.commitmentHash);
                console.log("  timestamp  :", record.timestamp);
                await store.save(record);
                break;
            }
            case "CertificateActivated": {
                const record = {
                    ...baseRecord,
                    certificateId: parsed.args.certificateId,
                    type: "ACTIVATED",
                    actor: parsed.args.actor,
                };
                console.log("[INDEXER:EVENT] CertificateActivated");
                console.log("  certId     :", record.certificateId.toString());
                console.log("  tx         :", record.txHash);
                console.log("  block      :", record.blockNumber);
                console.log("  actor      :", record.actor);
                console.log("  timestamp  :", record.timestamp);
                await store.save(record);
                break;
            }
            case "CertificateRevoked": {
                const record = {
                    ...baseRecord,
                    certificateId: parsed.args.certificateId,
                    type: "REVOKED",
                    actor: parsed.args.actor,
                };
                console.log("[INDEXER:EVENT] CertificateRevoked");
                console.log("  certId     :", record.certificateId.toString());
                console.log("  tx         :", record.txHash);
                console.log("  block      :", record.blockNumber);
                console.log("  actor      :", record.actor);
                console.log("  timestamp  :", record.timestamp);
                await store.save(record);
                break;
            }
        }
    }
    provider.on("block", async (blockNumber) => {
        try {
            if (blockNumber > lastProcessedBlock + 1) {
                console.log("[INDEXER:REPLAY]");
                console.log("  from       :", lastProcessedBlock + 1);
                console.log("  to         :", blockNumber);
            }
            await processLogs(lastProcessedBlock + 1, blockNumber);
            lastProcessedBlock = blockNumber;
        }
        catch (error) {
            console.error("[INDEXER:ERROR]");
            console.error("  block      :", blockNumber);
            console.error("  message    :", error.message);
        }
    });
}
