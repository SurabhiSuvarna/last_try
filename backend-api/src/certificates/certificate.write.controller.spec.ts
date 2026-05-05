/// <reference types="jest" />

import { Test } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";

import { CertificateWriteController } from "./certificate.write.controller";

describe("CertificateWriteController", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CertificateWriteController],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  /*//////////////////////////////////////////////////////////////
                              ISSUE
  //////////////////////////////////////////////////////////////*/

  it("issues a certificate", async () => {
    const res = await request(app.getHttpServer())
      .post("/certificates")
      .send({ commitmentHash: "0x" + "12".repeat(32) })
      .expect(201);

    expect(res.body).toEqual({
      accepted: true,
      commitmentHash: "0x" + "12".repeat(32),
    });
  });

  it("rejects invalid commitment hash", async () => {
    await request(app.getHttpServer())
      .post("/certificates")
      .send({ commitmentHash: "0x123" })
      .expect(400);
  });

  it("removes deprecated activate endpoint", async () => {
    await request(app.getHttpServer()).post("/certificates/1/activate").expect(404);
  });

  it("removes deprecated revoke endpoint", async () => {
    await request(app.getHttpServer()).post("/certificates/1/revoke").expect(404);
  });
});
