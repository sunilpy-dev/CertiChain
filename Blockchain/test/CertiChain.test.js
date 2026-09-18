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

  it("Should reject duplicate certificate ID registration", async function () {
    await certichain.authorizeIssuer(issuer.address);
    await certichain.connect(issuer).issueCertificate(sampleCertId, sampleHash);

    await expect(
      certichain.connect(issuer).issueCertificate(sampleCertId, sampleHash)
    ).to.be.revertedWith("CertiChain: Certificate already exists");
  });

  it("Should reject empty certificate ID", async function () {
    await certichain.authorizeIssuer(issuer.address);

    await expect(
      certichain.connect(issuer).issueCertificate("", sampleHash)
    ).to.be.revertedWith("CertiChain: Certificate ID cannot be empty");
  });

  it("Should reject zero bytes32 certificate hash", async function () {
    await certichain.authorizeIssuer(issuer.address);

    await expect(
      certichain.connect(issuer).issueCertificate(sampleCertId, ethers.ZeroHash)
    ).to.be.revertedWith("CertiChain: Certificate hash cannot be empty");
  });

  it("Should reject unauthorized wallet from revoking certificate", async function () {
    await certichain.authorizeIssuer(issuer.address);
    await certichain.connect(issuer).issueCertificate(sampleCertId, sampleHash);

    await expect(
      certichain.connect(unauthorized).revokeCertificate(sampleCertId)
    ).to.be.revertedWith("CertiChain: Caller is not an authorized issuer");
  });

  it("Should reject revocation of non-existent or inactive certificate", async function () {
    await certichain.authorizeIssuer(issuer.address);

    await expect(
      certichain.connect(issuer).revokeCertificate("CERT-NON-EXISTENT")
    ).to.be.revertedWith("CertiChain: Certificate is not active/issued");
  });

  it("Should prevent deauthorized issuer from issuing certificates", async function () {
    await certichain.authorizeIssuer(issuer.address);
    expect(await certichain.authorizedIssuers(issuer.address)).to.be.true;

    await expect(certichain.deauthorizeIssuer(issuer.address))
      .to.emit(certichain, "IssuerRevoked")
      .withArgs(issuer.address);

    expect(await certichain.authorizedIssuers(issuer.address)).to.be.false;

    await expect(
      certichain.connect(issuer).issueCertificate(sampleCertId, sampleHash)
    ).to.be.revertedWith("CertiChain: Caller is not an authorized issuer");
  });

  it("Should verify certificate validity states using isCertificateValid()", async function () {
    await certichain.authorizeIssuer(issuer.address);

    // 1. Non-existent certificate
    const [nonExist, nonIntact, nonIssued] = await certichain.isCertificateValid("CERT-NON-EXISTENT", sampleHash);
    expect(nonExist).to.be.false;
    expect(nonIntact).to.be.false;
    expect(nonIssued).to.be.false;

    // 2. Issued authentic certificate
    await certichain.connect(issuer).issueCertificate(sampleCertId, sampleHash);
    const [exists, intact, isIssued] = await certichain.isCertificateValid(sampleCertId, sampleHash);
    expect(exists).to.be.true;
    expect(intact).to.be.true;
    expect(isIssued).to.be.true;

    // 3. Issued certificate with tampered/different hash
    const fakeHash = ethers.keccak256(ethers.toUtf8Bytes("TAMPERED_BYTES"));
    const [tExists, tIntact, tIssued] = await certichain.isCertificateValid(sampleCertId, fakeHash);
    expect(tExists).to.be.true;
    expect(tIntact).to.be.false;
    expect(tIssued).to.be.true;

    // 4. Revoked certificate
    await certichain.connect(issuer).revokeCertificate(sampleCertId);
    const [rExists, rIntact, rIssued] = await certichain.isCertificateValid(sampleCertId, sampleHash);
    expect(rExists).to.be.true;
    expect(rIntact).to.be.true;
    expect(rIssued).to.be.false;
  });
});