const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CertiChain Smart Contract", function () {
  let certichain;
  let owner;
  let issuer;
  let unauthorized;

  const sampleCertId = "CERT-2026-000001";
  const sampleHash = ethers.keccak256(ethers.toUtf8Bytes("SAMPLE_PDF_BYTES"));

  beforeEach(async function () {
    [owner, issuer, unauthorized] = await ethers.getSigners();
    const CertiChain = await ethers.getContractFactory("CertiChain");
    certichain = await CertiChain.deploy(owner.address);
    await certichain.waitForDeployment();
  });

  it("Should allow owner to authorize a new issuer", async function () {
    await expect(certichain.authorizeIssuer(issuer.address))
      .to.emit(certichain, "IssuerAuthorized")
      .withArgs(issuer.address);

    expect(await certichain.authorizedIssuers(issuer.address)).to.be.true;
  });

  it("Should revert if attempting to authorize an already-authorized issuer", async function () {
    await certichain.authorizeIssuer(issuer.address);
    await expect(
      certichain.authorizeIssuer(issuer.address)
    ).to.be.revertedWith("CertiChain: Already authorized");
  });

  it("Should reject non-owner from authorizing an issuer", async function () {
    await expect(
      certichain.connect(unauthorized).authorizeIssuer(issuer.address)
    ).to.be.revertedWithCustomError(certichain, "OwnableUnauthorizedAccount");
  });

  it("Should maintain multi-tenant isolation (authorizing Institution A does not authorize Institution B)", async function () {
    const [_, instA, instB] = await ethers.getSigners();
    await certichain.authorizeIssuer(instA.address);

    expect(await certichain.authorizedIssuers(instA.address)).to.be.true;
    expect(await certichain.authorizedIssuers(instB.address)).to.be.false;
  });

  it("Should prevent an institution from self-authorizing", async function () {
    const [_, instA] = await ethers.getSigners();
    await expect(
      certichain.connect(instA).authorizeIssuer(instA.address)
    ).to.be.revertedWithCustomError(certichain, "OwnableUnauthorizedAccount");
  });

  it("Should allow authorized issuer to issue certificate", async function () {
    await certichain.authorizeIssuer(issuer.address);

    await expect(
      certichain.connect(issuer).issueCertificate(sampleCertId, sampleHash)
    )
      .to.emit(certichain, "CertificateIssued");

    const record = await certichain.getCertificate(sampleCertId);
    expect(record.id).to.equal(sampleCertId);
    expect(record.hash).to.equal(sampleHash);
    expect(record.issuer).to.equal(issuer.address);
    expect(record.status).to.equal(1n); // CertificateStatus.ISSUED
  });

  it("Should reject unauthorized wallet from issuing certificate", async function () {
    await expect(
      certichain.connect(unauthorized).issueCertificate(sampleCertId, sampleHash)
    ).to.be.revertedWith("CertiChain: Caller is not an authorized issuer");
  });

  it("Should allow authorized issuer to revoke certificate", async function () {
    await certichain.authorizeIssuer(issuer.address);
    await certichain.connect(issuer).issueCertificate(sampleCertId, sampleHash);

    await expect(
      certichain.connect(issuer).revokeCertificate(sampleCertId)
    )
      .to.emit(certichain, "CertificateRevoked");

    const record = await certichain.getCertificate(sampleCertId);
    expect(record.status).to.equal(2n); // CertificateStatus.REVOKED
    expect(record.revokedAt).to.be.gt(0n);
  });
});