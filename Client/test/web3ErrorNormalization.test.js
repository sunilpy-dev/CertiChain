import { describe, it } from 'node:test';
import assert from 'node:assert';
import { formatWeb3Error } from '../src/services/web3Service.js';

describe('Web3 Error Normalization & Categorization Suite', () => {
  it('1. Normalizes user rejection in MetaMask to USER_REJECTED_TRANSACTION', () => {
    const rawError = {
      code: 4001,
      message: 'MetaMask Tx Signature: User rejected the transaction.',
    };
    const err = formatWeb3Error(rawError);
    assert.strictEqual(err.name, 'Web3Error');
    assert.strictEqual(err.code, 'USER_REJECTED_TRANSACTION');
    assert.strictEqual(err.title, 'Transaction Cancelled');
    assert.strictEqual(err.message, 'The blockchain transaction was cancelled in MetaMask.');
    assert.ok(err.instruction.includes('MetaMask'));
  });

  it('2. Normalizes "could not coalesce error" and "Failed to fetch" to BLOCKCHAIN_NODE_UNAVAILABLE', () => {
    const rawError = new Error('could not coalesce error (error={ "code": -32603, "message": "Internal JSON-RPC error." }, method="estimateGas", url="http://127.0.0.1:8545")');
    const err = formatWeb3Error(rawError);
    assert.strictEqual(err.code, 'BLOCKCHAIN_NODE_UNAVAILABLE');
    assert.strictEqual(err.title, 'Blockchain Network Offline');
    assert.ok(err.message.includes('CertiChain could not connect to the local blockchain network'));
    assert.ok(!err.message.includes('could not coalesce error'));
    assert.ok(!err.message.includes('estimateGas'));
  });

  it('3. Sanitizes chrome-extension:// and long stack traces', () => {
    const rawError = new Error('chrome-extension://nkbihfbeogaeaoehlefnkodbefgpgknn/home.html#\nError at eval (webpack-internal:///./src/services/web3Service.js:325:13)');
    const err = formatWeb3Error(rawError);
    assert.ok(!err.message.includes('chrome-extension://'));
    assert.ok(!err.message.includes('webpack-internal'));
    assert.strictEqual(err.code, 'TRANSACTION_FAILED');
  });

  it('4. Normalizes BAD_DATA and decode errors to CONTRACT_UNAVAILABLE', () => {
    const rawError = {
      code: 'BAD_DATA',
      message: 'could not decode result data (value="0x", info={ "method": "getCertificate", "signature": "getCertificate(string)" }, code=BAD_DATA, version=6.13.5)',
    };
    const err = formatWeb3Error(rawError);
    assert.strictEqual(err.code, 'CONTRACT_UNAVAILABLE');
    assert.strictEqual(err.title, 'Smart Contract Unavailable');
    assert.ok(err.message.includes('configured CertiChain smart contract could not be found'));
    assert.ok(!err.message.includes('BAD_DATA'));
    assert.ok(!err.message.includes('value="0x"'));
  });

  it('5. Normalizes certificate not found on chain to CERTIFICATE_NOT_FOUND_ON_CHAIN', () => {
    const rawError = {
      code: 'CERTIFICATE_NOT_FOUND_ON_CHAIN',
      message: 'Certificate not found on chain.',
    };
    const err = formatWeb3Error(rawError);
    assert.strictEqual(err.code, 'CERTIFICATE_NOT_FOUND_ON_CHAIN');
    assert.strictEqual(err.title, 'Certificate Not Found On Chain');
    assert.ok(err.message.includes('not registered on the currently connected CertiChain blockchain'));
  });

  it('6. Normalizes custom contract reverts (UNAUTHORIZED_ISSUER_WALLET, CERTIFICATE_NOT_ISSUED)', () => {
    const rawError1 = new Error('execution reverted: Caller is not an authorized issuer');
    const err1 = formatWeb3Error(rawError1);
    assert.strictEqual(err1.code, 'UNAUTHORIZED_ISSUER_WALLET');
    assert.strictEqual(err1.title, 'Unauthorized Issuer Account');
    assert.ok(err1.message.includes('not authorized as an institutional certificate issuer'));

    const rawError2 = new Error('execution reverted: Certificate is not active/issued');
    const err2 = formatWeb3Error(rawError2);
    assert.strictEqual(err2.code, 'CERTIFICATE_NOT_ISSUED');
    assert.strictEqual(err2.title, 'Certificate Ineligible for Revocation');
    assert.ok(err2.message.includes('not in active/issued status'));
  });

  it('7. Normalizes BACKEND_SYNC_FAILED and ONCHAIN_VERIFICATION_FAILED', () => {
    const rawError1 = {
      code: 'BACKEND_SYNC_FAILED',
      message: 'final CertiChain synchronization could not be completed.',
    };
    const err1 = formatWeb3Error(rawError1);
    assert.strictEqual(err1.code, 'BACKEND_SYNC_FAILED');
    assert.strictEqual(err1.title, 'Backend State Sync Failed');
    assert.ok(err1.message.includes('final CertiChain synchronization could not be completed'));

    const rawError2 = {
      code: 'ONCHAIN_VERIFICATION_FAILED',
      message: 'could not verify the expected certificate state',
    };
    const err2 = formatWeb3Error(rawError2);
    assert.strictEqual(err2.code, 'ONCHAIN_VERIFICATION_FAILED');
    assert.strictEqual(err2.title, 'On-Chain Verification Failed');
    assert.ok(err2.message.includes('could not verify the expected certificate state'));
  });
});
